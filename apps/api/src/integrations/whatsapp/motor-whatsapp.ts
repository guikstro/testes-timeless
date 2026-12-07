import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Optional } from "@nestjs/common";
import { EventEmitter } from "events";
import type { ConnectionState, WASocket } from "baileys";
import * as QRCode from "qrcode";
import { PrismaService } from "../../common/prisma/prisma.service";
import { EncryptionService } from "../../common/encryption/encryption.service";
import { apagaSessaoDoBanco, carregaSessaoDoBanco, instanciasComSessao } from "./sessao-no-banco";
import {
  EstadoDaConexao,
  EventoDoMotor,
  MidiaGuardada,
  audioDaMensagem,
  eventoDeConexao,
  eventoDeMensagem,
  ehRecente,
  mensagensDoHistorico,
} from "./evento-do-motor";
import { MidiasDaConversaService, TAMANHO_MAXIMO_DA_MIDIA } from "./midias-da-conversa.service";
import type { WAMessage } from "baileys";

/** Códigos de `DisconnectReason` do Baileys usados aqui. */
const DESCONECTADO_PELO_CELULAR = 401;
const REINICIO_APOS_PAREAR = 515;
/** O número foi banido ou bloqueado: insistir não adianta e pode piorar. */
const PROIBIDO = 403;
/** Outra conexão abriu com a mesma sessão (comum por segundos durante uma publicação). */
const SUBSTITUIDA = 440;

/** Espera antes de cada nova tentativa: 2 s, 4 s, 8 s... até 2 min, para sempre enquanto o número estiver pareado. */
export function esperaDaTentativa(tentativa: number): number {
  return Math.min(120_000, 1000 * 2 ** Math.min(Math.max(tentativa, 1), 7));
}
/** De quanto em quanto tempo a vigilância confere se algum número pareado ficou sem conexão. */
const VIGILANCIA_A_CADA_MS = 2 * 60 * 1000;

/** O Baileys escreve muito no log; o que importa aqui já vira evento ou erro. */
const LOG_SILENCIOSO = {
  level: "silent",
  child: () => LOG_SILENCIOSO,
  trace: () => undefined,
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

interface Instancia {
  socket: WASocket;
  estado: EstadoDaConexao;
  qr: string | null;
}

export interface QrCodeDoWhatsApp {
  /** Data URI (`data:image/png;base64,...`) pronto para um `<img src>`. */
  base64: string | null;
  code: string | null;
}

/**
 * O WhatsApp por QR Code rodando dentro da API, no lugar da Evolution.
 *
 * Uma conexão (socket do Baileys) por instância, mantida em memória. Por isso
 * precisa existir uma única cópia deste serviço por processo: duas cópias
 * abririam duas conexões para o mesmo número e uma derrubaria a outra.
 */
@Injectable()
export class MotorWhatsApp implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(MotorWhatsApp.name);
  private readonly instancias = new Map<string, Instancia>();
  private readonly eventos = new EventEmitter();
  /** Números já pareados: estes nunca ficam sem conexão por muito tempo (ver `vigia`). */
  private readonly pareadas = new Set<string>();
  private readonly tentativas = new Map<string, number>();
  private readonly religando = new Map<string, NodeJS.Timeout>();
  private vigilancia: NodeJS.Timeout | null = null;
  /** Por número, a fila das mensagens: o áudio baixando não deixa a seguinte passar na frente. */
  private readonly filas = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cifra: EncryptionService,
    @Optional() private readonly midias?: MidiasDaConversaService,
  ) {}

  /**
   * Reabre as sessões salvas. No bootstrap, e não no init, para os ouvintes
   * (`aoEvento`) já estarem registrados quando o primeiro evento sair.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      for (const instanceName of await instanciasComSessao(this.prisma)) {
        // Uma sessão com problema não pode impedir as outras de subir.
        await this.conecta(instanceName).catch((erro) => this.religaDepois(instanceName, "subida", erro));
      }
    } catch (erro) {
      this.logger.error(JSON.stringify({ event: "whatsapp_reconexao_falhou", message: (erro as Error).message }));
    }
    this.vigilancia = setInterval(() => this.vigia(), VIGILANCIA_A_CADA_MS);
    this.vigilancia.unref?.();
  }

  /**
   * Rede de segurança: número pareado sem conexão e sem religação marcada é
   * religado aqui. Cobre a queda que escapou de todos os outros caminhos.
   */
  private vigia(): void {
    for (const instanceName of this.pareadas) {
      if (this.instancias.has(instanceName) || this.religando.has(instanceName)) continue;
      this.logger.warn(JSON.stringify({ event: "whatsapp_vigilancia_religou", instanceName }));
      this.conecta(instanceName).catch((erro) => this.religaDepois(instanceName, "vigilância", erro));
    }
  }

  /** Marca uma nova tentativa com espera crescente. Uma por número: não empilha. */
  private religaDepois(instanceName: string, motivo: string, erro?: unknown, esperaMinima = 0): void {
    if (this.religando.has(instanceName)) return;
    const tentativa = (this.tentativas.get(instanceName) ?? 0) + 1;
    this.tentativas.set(instanceName, tentativa);
    const espera = Math.max(esperaMinima, esperaDaTentativa(tentativa));
    this.logger.warn(
      JSON.stringify({ event: "whatsapp_religando", instanceName, motivo, tentativa, esperaMs: espera, message: (erro as Error | undefined)?.message }),
    );
    const timer = setTimeout(() => {
      this.religando.delete(instanceName);
      this.conecta(instanceName).catch((falha) => this.religaDepois(instanceName, "tentativa falhou", falha));
    }, espera);
    timer.unref?.();
    this.religando.set(instanceName, timer);
  }

  /** Fecha as conexões sem deslogar: a sessão fica salva para a próxima subida. */
  onApplicationShutdown(): void {
    if (this.vigilancia) clearInterval(this.vigilancia);
    for (const timer of this.religando.values()) clearTimeout(timer);
    this.religando.clear();
    this.pareadas.clear();
    for (const { socket } of this.instancias.values()) socket.end(undefined);
    this.instancias.clear();
  }

  aoEvento(ouvinte: (evento: EventoDoMotor) => Promise<unknown>): void {
    this.eventos.on("evento", (evento: EventoDoMotor) => {
      ouvinte(evento).catch((erro) =>
        this.logger.error(JSON.stringify({ event: "whatsapp_evento_falhou", tipo: evento.event, message: erro.message })),
      );
    });
  }

  /**
   * A versão do WhatsApp Web que o Baileys anuncia. A que vem no pacote envelhece
   * e o WhatsApp passa a recusar o pareamento (405, sem QR). Busca a atual e
   * guarda por 6 h; se a busca falhar, usa a última conhecida ou a do pacote.
   */
  private versaoEmCache: { versao: [number, number, number]; em: number } | null = null;
  private async versaoDoWhatsApp(baileys: typeof import("baileys")): Promise<[number, number, number] | undefined> {
    if (this.versaoEmCache && Date.now() - this.versaoEmCache.em < 6 * 60 * 60 * 1000) return this.versaoEmCache.versao;
    try {
      const { version } = await baileys.fetchLatestBaileysVersion();
      this.versaoEmCache = { versao: version as [number, number, number], em: Date.now() };
      return this.versaoEmCache.versao;
    } catch (erro) {
      this.logger.warn(JSON.stringify({ event: "whatsapp_versao_nao_obtida", message: (erro as Error).message }));
      return this.versaoEmCache?.versao;
    }
  }

  /** Abre a conexão da instância. Se já estiver aberta ou abrindo, não faz nada. */
  async conecta(instanceName: string): Promise<void> {
    if (this.instancias.has(instanceName)) return;

    // Carregado sob demanda: o pacote é ESM e só o Node 22+ consegue carregá-lo daqui.
    const baileys = await import("baileys");
    const { state, salvaCredenciais } = await carregaSessaoDoBanco(instanceName, this.prisma, this.cifra, baileys);

    const socket = baileys.makeWASocket({
      // Sem a versão atual, o WhatsApp recusa a conexão (405) antes de mandar o QR.
      version: await this.versaoDoWhatsApp(baileys),
      auth: { creds: state.creds, keys: baileys.makeCacheableSignalKeyStore(state.keys, LOG_SILENCIOSO) },
      logger: LOG_SILENCIOSO,
      // Sem isto o celular para de tocar notificação enquanto a API estiver conectada.
      markOnlineOnConnect: false,
    });
    const instancia: Instancia = { socket, estado: "connecting", qr: null };
    this.instancias.set(instanceName, instancia);
    if (state.creds.me) this.pareadas.add(instanceName);

    socket.ev.on("creds.update", salvaCredenciais);
    socket.ev.on("connection.update", (atualizacao) =>
      this.aoMudarConexao(instanceName, instancia, atualizacao, Boolean(state.creds.me)),
    );
    socket.ev.on("messages.upsert", ({ messages, type }) => {
      // O servidor marca como "append" o que ficou na fila enquanto esta
      // conexão estava fora (um deploy, uma queda). São mensagens reais do
      // lead e respostas da equipe, e descartá-las deixava buracos na
      // conversa. Só as recentes entram: o histórico antigo não é novidade, e
      // a ingestão ignora a mensagem que já conhece.
      const agora = Date.now();
      for (const mensagem of messages) {
        if (type !== "notify" && !(type === "append" && ehRecente(mensagem, agora))) continue;
        this.repassa(instanceName, mensagem, (alvo) => baileys.downloadMediaMessage(alvo, "buffer", {}, {
          logger: LOG_SILENCIOSO as never,
          reuploadRequest: socket.updateMediaMessage,
        }) as Promise<Buffer>);
      }
    });
    // O histórico que o celular manda: ao parear, e quando o sistema pede
    // (`pedeHistorico`). É por ele que voltam as respostas dadas no celular
    // antes de o sistema saber guardá-las.
    socket.ev.on("messaging-history.set", ({ chats, messages, syncType }) => {
      const aproveitadas = mensagensDoHistorico(chats ?? [], messages ?? [], Date.now());
      this.logger.log(
        JSON.stringify({ event: "historico_recebido", syncType, mensagens: messages?.length ?? 0, aproveitadas: aproveitadas.length }),
      );
      for (const mensagem of aproveitadas) this.emite(eventoDeMensagem(instanceName, mensagem, { historico: true }));
    });
  }

  /**
   * Pede ao celular as mensagens de uma conversa anteriores à âncora. A
   * resposta chega depois, pelo evento de histórico. Devolve false quando a
   * conexão não está aberta.
   */
  async pedeHistorico(
    instanceName: string,
    ancora: { remoteJid: string; fromMe: boolean; id: string; timestampMs: number },
    quantidade: number,
  ): Promise<boolean> {
    const instancia = this.instancias.get(instanceName);
    if (instancia?.estado !== "open") return false;
    await instancia.socket.fetchMessageHistory(
      quantidade,
      { remoteJid: ancora.remoteJid, fromMe: ancora.fromMe, id: ancora.id },
      ancora.timestampMs,
    );
    return true;
  }

  estado(instanceName: string): EstadoDaConexao {
    return this.instancias.get(instanceName)?.estado ?? "close";
  }

  /** O QR atual. Vem vazio nos primeiros segundos; a tela consulta de novo sozinha. */
  async qrCode(instanceName: string): Promise<QrCodeDoWhatsApp> {
    await this.conecta(instanceName);
    const qr = this.instancias.get(instanceName)?.qr ?? null;
    return { code: qr, base64: qr ? await QRCode.toDataURL(qr) : null };
  }

  /**
   * Código de 8 letras para conectar pelo número, sem QR. O pedido só é
   * aceito com o socket pronto para parear, que é quando o primeiro QR chega;
   * por isso espera o QR (até ~15 s) antes de pedir.
   */
  async codigoDeParear(instanceName: string, telefoneEmDigitos: string): Promise<string> {
    await this.conecta(instanceName);
    for (let tentativa = 0; tentativa < 60; tentativa++) {
      const instancia = this.instancias.get(instanceName);
      if (instancia?.estado === "open") throw new Error("A conexão já está aberta.");
      if (instancia?.qr) return instancia.socket.requestPairingCode(telefoneEmDigitos);
      if (!instancia) await this.conecta(instanceName);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("O WhatsApp não ficou pronto para gerar o código.");
  }

  /** Dígitos do número pareado (`5511999999999`), ou null antes de parear. */
  numeroConectado(instanceName: string): string | null {
    const id = this.instancias.get(instanceName)?.socket.user?.id;
    return id?.split(/[:@]/)[0] || null;
  }

  async enviaTexto(instanceName: string, telefoneEmDigitos: string, texto: string): Promise<{ externalId: string }> {
    const instancia = this.instancias.get(instanceName);
    if (instancia?.estado !== "open") {
      throw new Error("O WhatsApp não está conectado. Reconecte para enviar mensagens.");
    }

    const enviada = await instancia.socket.sendMessage(`${telefoneEmDigitos}@s.whatsapp.net`, { text: texto });
    if (!enviada?.key.id) throw new Error("O WhatsApp não confirmou o envio da mensagem.");
    return { externalId: enviada.key.id };
  }

  /**
   * Endereço da foto de perfil de um contato, ou null quando ele não tem foto,
   * esconde a foto ou a conexão está fechada. Só leitura: não muda nada no
   * aparelho. O endereço vale por alguns dias; quem guarda busca de novo depois.
   */
  async fotoDoPerfil(instanceName: string, telefoneEmDigitos: string): Promise<string | null> {
    const instancia = this.instancias.get(instanceName);
    if (instancia?.estado !== "open") return null;
    try {
      const url = await Promise.race([
        instancia.socket.profilePictureUrl(`${telefoneEmDigitos}@s.whatsapp.net`, "image"),
        new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 8_000)),
      ]);
      return url ?? null;
    } catch {
      // 401/404 do WhatsApp: sem foto ou foto só para contatos.
      return null;
    }
  }

  /** Desliga o aparelho e apaga a sessão. Conectar de novo pede outro QR. */
  async desconecta(instanceName: string): Promise<void> {
    const instancia = this.instancias.get(instanceName);
    this.instancias.delete(instanceName);
    // Quem desconectou foi a pessoa: nada de religar sozinho.
    this.pareadas.delete(instanceName);
    this.tentativas.delete(instanceName);
    const timer = this.religando.get(instanceName);
    if (timer) clearTimeout(timer);
    this.religando.delete(instanceName);

    if (instancia) {
      // Sem ouvinte, o "close" do logout não vira evento: quem desconectou foi
      // a pessoa, e o status certo é o que o serviço grava, não uma queda.
      instancia.socket.ev.removeAllListeners("connection.update");
      await instancia.socket.logout().catch(() => undefined);
    }
    await apagaSessaoDoBanco(instanceName, this.prisma);
  }

  private aoMudarConexao(
    instanceName: string,
    instancia: Instancia,
    { connection, lastDisconnect, qr }: Partial<ConnectionState>,
    jaPareado: boolean,
  ): void {
    if (qr) instancia.qr = qr;
    if (!connection) return;

    instancia.estado = connection;
    if (connection === "open") {
      instancia.qr = null;
      this.pareadas.add(instanceName);
      this.tentativas.delete(instanceName);
    }
    if (connection === "close") this.aoFechar(instanceName, instancia, lastDisconnect?.error, jaPareado);

    this.emite(eventoDeConexao(instanceName, connection));
  }

  /**
   * Quedas de rede reconectam sozinhas. Não reconecta quando o celular
   * desconectou, nem quando ninguém leu o QR a tempo: aí seria gerar QR para
   * sempre, sem ninguém olhando.
   */
  private aoFechar(instanceName: string, instancia: Instancia, erro: Error | undefined, jaPareado: boolean): void {
    if (this.instancias.get(instanceName) === instancia) this.instancias.delete(instanceName);

    const codigo = (erro as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
    // Registrado para a próxima vez que o QR "não aparecer": o código diz o porquê.
    this.logger.log(JSON.stringify({ event: "whatsapp_conexao_fechou", instanceName, codigo, jaPareado }));
    if (codigo === DESCONECTADO_PELO_CELULAR || codigo === PROIBIDO) {
      // Saiu pelo celular, ou o número foi bloqueado: só um QR novo resolve.
      this.pareadas.delete(instanceName);
      this.tentativas.delete(instanceName);
      if (codigo === DESCONECTADO_PELO_CELULAR) void apagaSessaoDoBanco(instanceName, this.prisma);
      return;
    }
    if (codigo === REINICIO_APOS_PAREAR) {
      // Pedido normal do WhatsApp logo depois de parear: religa na hora.
      this.conecta(instanceName).catch((falha) => this.religaDepois(instanceName, "reinício após parear", falha));
      return;
    }
    if (jaPareado || this.pareadas.has(instanceName)) {
      // Outra cópia da API abriu a mesma sessão (publicação em andamento):
      // espera ela terminar em vez de disputar e derrubar as duas.
      this.religaDepois(instanceName, `queda ${codigo ?? "sem código"}`, erro, codigo === SUBSTITUIDA ? 30_000 : 0);
    }
  }

  /**
   * Passa a mensagem adiante; se for áudio, baixa e guarda antes, para a
   * conversa poder tocá-lo. Falhar ao baixar nunca segura a mensagem: ela
   * segue como "[Áudio]", como antes.
   */
  private repassa(instanceName: string, mensagem: WAMessage, baixa: (alvo: WAMessage) => Promise<Buffer>): void {
    const anterior = this.filas.get(instanceName) ?? Promise.resolve();
    const proxima = anterior.then(async () => {
      const midia = await this.guardaAudio(instanceName, mensagem, baixa);
      this.emite(eventoDeMensagem(instanceName, mensagem, midia ? { midia } : {}));
    });
    this.filas.set(instanceName, proxima.catch(() => undefined));
  }

  private async guardaAudio(
    instanceName: string,
    mensagem: WAMessage,
    baixa: (alvo: WAMessage) => Promise<Buffer>,
  ): Promise<MidiaGuardada | null> {
    const audio = audioDaMensagem(mensagem.message);
    if (!audio || !this.midias) return null;
    if (Number(audio.fileLength ?? 0) > TAMANHO_MAXIMO_DA_MIDIA) return null;
    let limite: NodeJS.Timeout | undefined;
    try {
      const bytes = await Promise.race([
        baixa(mensagem),
        new Promise<never>((_, rejeita) => {
          limite = setTimeout(() => rejeita(new Error("tempo esgotado")), 20_000);
        }),
      ]);
      const nome = await this.midias.guardar(bytes, audio.mimetype);
      const segundos = Number(audio.seconds);
      return {
        nome,
        tipo: (audio.mimetype ?? "audio/ogg").split(";")[0].trim(),
        ...(Number.isFinite(segundos) && segundos > 0 ? { segundos } : {}),
      };
    } catch (erro) {
      this.logger.warn(JSON.stringify({ event: "audio_nao_baixado", instanceName, error: String(erro).slice(0, 160) }));
      return null;
    } finally {
      if (limite) clearTimeout(limite);
    }
  }

  private emite(evento: EventoDoMotor): void {
    this.eventos.emit("evento", evento);
  }
}
