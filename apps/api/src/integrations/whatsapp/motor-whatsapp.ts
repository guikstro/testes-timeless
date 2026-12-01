import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { EventEmitter } from "events";
import type { ConnectionState, WASocket } from "baileys";
import * as QRCode from "qrcode";
import { PrismaService } from "../../common/prisma/prisma.service";
import { EncryptionService } from "../../common/encryption/encryption.service";
import { apagaSessaoDoBanco, carregaSessaoDoBanco, instanciasComSessao } from "./sessao-no-banco";
import { EstadoDaConexao, EventoDoMotor, eventoDeConexao, eventoDeMensagem, ehRecente, mensagensDoHistorico } from "./evento-do-motor";

/** Códigos de `DisconnectReason` do Baileys usados aqui. */
const DESCONECTADO_PELO_CELULAR = 401;
const REINICIO_APOS_PAREAR = 515;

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

  constructor(
    private readonly prisma: PrismaService,
    private readonly cifra: EncryptionService,
  ) {}

  /**
   * Reabre as sessões salvas. No bootstrap, e não no init, para os ouvintes
   * (`aoEvento`) já estarem registrados quando o primeiro evento sair.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      for (const instanceName of await instanciasComSessao(this.prisma)) {
        await this.conecta(instanceName);
      }
    } catch (erro) {
      this.logger.error(JSON.stringify({ event: "whatsapp_reconexao_falhou", message: (erro as Error).message }));
    }
  }

  /** Fecha as conexões sem deslogar: a sessão fica salva para a próxima subida. */
  onApplicationShutdown(): void {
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
        this.emite(eventoDeMensagem(instanceName, mensagem));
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

  /** Desliga o aparelho e apaga a sessão. Conectar de novo pede outro QR. */
  async desconecta(instanceName: string): Promise<void> {
    const instancia = this.instancias.get(instanceName);
    this.instancias.delete(instanceName);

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
    if (connection === "open") instancia.qr = null;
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
    if (codigo === DESCONECTADO_PELO_CELULAR) {
      void apagaSessaoDoBanco(instanceName, this.prisma);
      return;
    }
    if (jaPareado || codigo === REINICIO_APOS_PAREAR) {
      this.conecta(instanceName).catch((falha) =>
        this.logger.error(JSON.stringify({ event: "whatsapp_reconexao_falhou", instanceName, message: falha.message })),
      );
    }
  }

  private emite(evento: EventoDoMotor): void {
    this.eventos.emit("evento", evento);
  }
}
