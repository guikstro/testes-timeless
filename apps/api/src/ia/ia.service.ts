import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service";
import { cabeMaisUm, configuracaoDaCota, fimDoDiaDaCota, inicioDoDiaDaCota, RecursoDeIa } from "./cota";
import { FalhaDoModelo, MODELO_DE_IA, ModeloDeIa, PedidoAoModelo, RespostaDoModelo } from "./modelo";

export type MotivoDeIaIndisponivel =
  | "sem_chave"
  | "desligada"
  | "cota_do_dia"
  | "cota_do_cliente"
  | "pausada"
  | "falha";

/** A IA não respondeu. Quem chama mostra a tela sem ela, nunca quebra. */
export class IaIndisponivel extends Error {
  constructor(readonly motivo: MotivoDeIaIndisponivel) {
    super(`IA indisponível: ${motivo}`);
  }
}

export interface SituacaoDaIa {
  /** Existe chave no servidor. */
  configurada: boolean;
  ligada: boolean;
  modelo: string | null;
  /** Quando o Google recusou por cota, até quando a IA fica parada. */
  pausadaAte: string | null;
  usadosHoje: number;
  limiteDoCliente: number;
  limitePadrao: number;
  limitePersonalizado: boolean;
  /** Quando a cota do Google volta (meia-noite do Pacífico). */
  renovaEm: string;
}

/**
 * O ponto único por onde passa todo pedido ao Gemini: confere se a IA está
 * ligada, se cabe na cota, chama o modelo e registra o uso.
 */
@Injectable()
export class IaService {
  private readonly logger = new Logger(IaService.name);
  /** Depois de um 429, ninguém chama o Google até esta hora. */
  private pausadaAte: Date | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(MODELO_DE_IA) private readonly modelo: ModeloDeIa | null,
  ) {}

  get configurada(): boolean {
    return Boolean(this.modelo);
  }

  async gera(organizationId: string, recurso: RecursoDeIa, pedido: PedidoAoModelo): Promise<RespostaDoModelo> {
    if (!this.modelo) throw new IaIndisponivel("sem_chave");
    const agora = new Date();
    if (this.pausadaAte && this.pausadaAte > agora) throw new IaIndisponivel("pausada");

    const organizacao = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { iaLigada: true, iaLimiteDiario: true },
    });
    if (!organizacao?.iaLigada) throw new IaIndisponivel("desligada");

    const desde = inicioDoDiaDaCota(agora);
    const [usadosHoje, usadosPeloCliente] = await Promise.all([
      this.prisma.iaUso.count({ where: { createdAt: { gte: desde } } }),
      this.prisma.iaUso.count({ where: { organizationId, createdAt: { gte: desde } } }),
    ]);
    const recusa = cabeMaisUm({
      recurso,
      usadosHoje,
      usadosPeloCliente,
      limiteDoCliente: organizacao.iaLimiteDiario,
      configuracao: configuracaoDaCota(),
    });
    if (recusa) throw new IaIndisponivel(recusa);

    try {
      const resposta = await this.modelo.gera(pedido);
      await this.registra(organizationId, recurso, "ok", resposta.tokensEntrada, resposta.tokensSaida);
      return resposta;
    } catch (erro) {
      const falha = erro instanceof FalhaDoModelo ? erro : new FalhaDoModelo("outra", String(erro));
      await this.registra(organizationId, recurso, falha.tipo === "outra" ? "erro" : "cota", 0, 0);
      this.logger.warn(JSON.stringify({ event: "ia_falhou", recurso, tipo: falha.tipo, erro: falha.message }));
      if (falha.tipo === "cota_por_dia") {
        this.pausadaAte = fimDoDiaDaCota(agora);
        throw new IaIndisponivel("pausada");
      }
      if (falha.tipo === "cota_por_minuto") {
        this.pausadaAte = new Date(agora.getTime() + 60_000);
        throw new IaIndisponivel("pausada");
      }
      throw new IaIndisponivel("falha");
    }
  }

  async situacao(organizationId: string): Promise<SituacaoDaIa> {
    const agora = new Date();
    const configuracao = configuracaoDaCota();
    const [organizacao, usadosHoje] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { iaLigada: true, iaLimiteDiario: true },
      }),
      this.prisma.iaUso.count({ where: { organizationId, createdAt: { gte: inicioDoDiaDaCota(agora) } } }),
    ]);
    return {
      configurada: this.configurada,
      ligada: organizacao?.iaLigada ?? false,
      modelo: this.modelo?.nome ?? null,
      pausadaAte: this.pausadaAte && this.pausadaAte > agora ? this.pausadaAte.toISOString() : null,
      usadosHoje,
      limiteDoCliente: organizacao?.iaLimiteDiario ?? configuracao.limitePorCliente,
      limitePadrao: configuracao.limitePorCliente,
      limitePersonalizado: organizacao?.iaLimiteDiario != null,
      renovaEm: fimDoDiaDaCota(agora).toISOString(),
    };
  }

  private async registra(organizationId: string, recurso: RecursoDeIa, resultado: string, entrada: number, saida: number) {
    await this.prisma.iaUso
      .create({
        data: {
          organizationId,
          recurso,
          modelo: this.modelo?.nome ?? "",
          resultado,
          tokensEntrada: entrada,
          tokensSaida: saida,
        },
      })
      .catch((erro: Error) => this.logger.error(JSON.stringify({ event: "ia_uso_nao_gravado", erro: erro.message })));
  }
}
