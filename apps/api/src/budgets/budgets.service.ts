import { HttpStatus, Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service";
import { AppException } from "../common/exceptions/app-exception";
import { situacaoDaVerba, SituacaoDaVerba } from "./calculo-da-verba";
import { Autor, AuditoriaService } from "../auditoria/auditoria.service";
import { SalvarVerbaDto } from "./dto/salvar-verba.dto";
import { RegistrarRecargaDto } from "./dto/registrar-recarga.dto";
import { primeiraRecarga, saldoPorRecargas } from "./saldo-das-contas";

/**
 * A verba combinada com o cliente, e quanto dela já foi.
 *
 * O gasto vem da mesma tabela que alimenta o resto do produto, para não haver
 * dois números diferentes para a mesma pergunta. E as datas são comparadas
 * como dia civil, sem conversão de fuso: tanto a verba quanto o gasto diário
 * são dia de calendário gravado à meia-noite UTC, e converter um deles faria
 * o primeiro e o último dia do mês entrarem na conta errada.
 */
@Injectable()
export class BudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Todas as verbas, da mais recente para a mais antiga. */
  listar(organizationId: string) {
    return this.prisma.budget.findMany({
      where: { organizationId },
      orderBy: { startsOn: "desc" },
      take: 50,
    });
  }

  /**
   * A verba que vale hoje.
   *
   * A que já começou e ainda não terminou. Havendo mais de uma candidata,
   * vence a que começou por último: é o jeito de um aporte novo substituir o
   * anterior sem exigir que alguém volte para encerrar o antigo à mão.
   */
  private async vigente(organizationId: string, hoje: Date) {
    return this.prisma.budget.findFirst({
      where: {
        organizationId,
        startsOn: { lte: hoje },
        OR: [{ endsOn: null }, { endsOn: { gte: hoje } }],
      },
      orderBy: { startsOn: "desc" },
    });
  }

  /**
   * Situação da verba de hoje.
   *
   * Devolve `null` quando não há verba declarada, e a tela precisa tratar isso
   * como convite a declarar uma — não como zero. Verba não declarada e verba
   * zerada são coisas diferentes.
   */
  async resumo(organizationId: string, agora = new Date()): Promise<SituacaoDaVerba | null> {
    const hoje = new Date(`${agora.toISOString().slice(0, 10)}T00:00:00.000Z`);
    const verba = await this.vigente(organizationId, hoje);
    if (!verba) return null;

    const ate = verba.endsOn && verba.endsOn < hoje ? verba.endsOn : hoje;

    const gasto = await this.prisma.adSpend.aggregate({
      where: {
        campaign: { organizationId },
        date: { gte: verba.startsOn, lte: ate },
      },
      _sum: { spendCents: true },
    });

    return situacaoDaVerba(verba, gasto._sum.spendCents ?? 0, agora);
  }

  async criar(autor: Autor, dto: SalvarVerbaDto) {
    this.conferePeriodo(dto);
    const verba = await this.prisma.budget.create({
      data: {
        organizationId: autor.organizationId,
        startsOn: new Date(`${dto.de}T00:00:00.000Z`),
        endsOn: dto.ate ? new Date(`${dto.ate}T00:00:00.000Z`) : null,
        amountCents: dto.valorCentavos,
        label: dto.rotulo?.trim() || null,
      },
    });
    await this.auditoria.registra(autor, {
      acao: "BUDGET_CREATED",
      entidade: "Budget",
      entidadeId: verba.id,
      depois: resumoDaVerba(verba),
    });
    return verba;
  }

  async atualizar(autor: Autor, id: string, dto: SalvarVerbaDto) {
    this.conferePeriodo(dto);
    const antes = await this.suaOuErro(autor.organizationId, id);

    const depois = await this.prisma.budget.update({
      where: { id },
      data: {
        startsOn: new Date(`${dto.de}T00:00:00.000Z`),
        endsOn: dto.ate ? new Date(`${dto.ate}T00:00:00.000Z`) : null,
        amountCents: dto.valorCentavos,
        label: dto.rotulo?.trim() || null,
      },
    });
    await this.auditoria.registra(autor, {
      acao: "BUDGET_UPDATED",
      entidade: "Budget",
      entidadeId: id,
      antes: resumoDaVerba(antes),
      depois: resumoDaVerba(depois),
    });
    return depois;
  }

  async remover(autor: Autor, id: string): Promise<void> {
    const verba = await this.suaOuErro(autor.organizationId, id);
    await this.prisma.budget.delete({ where: { id } });
    await this.auditoria.registra(autor, {
      acao: "BUDGET_DELETED",
      entidade: "Budget",
      entidadeId: id,
      antes: resumoDaVerba(verba),
    });
  }

  /** O `organizationId` no filtro é o que impede mexer na verba de outro cliente. */
  private async suaOuErro(organizationId: string, id: string) {
    const verba = await this.prisma.budget.findFirst({ where: { id, organizationId } });
    if (!verba) {
      throw new AppException("NOT_FOUND", "Verba não encontrada.", HttpStatus.NOT_FOUND);
    }
    return verba;
  }

  private conferePeriodo(dto: SalvarVerbaDto): void {
    // Uma janela invertida faria a verba parecer consumida por gasto que
    // aconteceu fora dela, sem erro visível em lugar nenhum.
    if (dto.ate && dto.ate < dto.de) {
      throw new AppException(
        "PERIODO_INVALIDO",
        "A data final precisa ser igual ou depois da inicial.",
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /**
   * As recargas das contas pré-pagas e o saldo que elas dão, por plataforma.
   * Só a plataforma com recarga registrada tem saldo aqui; a Meta informa o
   * próprio saldo na saúde da conta.
   */
  async recargas(organizationId: string) {
    const recargas = await this.prisma.adTopUp.findMany({
      where: { organizationId },
      orderBy: { paidOn: "desc" },
      take: 100,
    });
    const saldos: Record<string, ReturnType<typeof saldoPorRecargas>> = {};
    for (const plataforma of ["GOOGLE", "META"] as const) {
      const daPlataforma = recargas.filter((r) => r.platform === plataforma);
      const desde = primeiraRecarga(daPlataforma);
      if (!desde) continue;
      const gasto = await this.prisma.adSpend.aggregate({
        where: { date: { gte: desde }, campaign: { organizationId, platform: plataforma } },
        _sum: { spendCents: true },
      });
      saldos[plataforma] = saldoPorRecargas(daPlataforma, gasto._sum.spendCents ?? 0);
    }
    return {
      saldos,
      recargas: recargas.map((r) => ({
        id: r.id,
        plataforma: r.platform,
        valorCentavos: r.amountCents,
        pagoEm: r.paidOn.toISOString().slice(0, 10),
        observacao: r.note,
      })),
    };
  }

  async registrarRecarga(autor: Autor, dto: RegistrarRecargaDto) {
    const recarga = await this.prisma.adTopUp.create({
      data: {
        organizationId: autor.organizationId,
        platform: dto.plataforma,
        amountCents: dto.valorCentavos,
        paidOn: new Date(`${dto.pagoEm.slice(0, 10)}T00:00:00.000Z`),
        note: dto.observacao?.trim() || null,
      },
    });
    await this.auditoria.registra(autor, {
      acao: "AD_TOPUP_CREATED",
      entidade: "AdTopUp",
      entidadeId: recarga.id,
      depois: { plataforma: recarga.platform, valorCentavos: recarga.amountCents, pagoEm: dto.pagoEm.slice(0, 10) },
    });
    return recarga;
  }

  async removerRecarga(autor: Autor, id: string) {
    const recarga = await this.prisma.adTopUp.findFirst({ where: { id, organizationId: autor.organizationId } });
    if (!recarga) throw new AppException("RECARGA_NAO_ENCONTRADA", "Recarga não encontrada.", HttpStatus.NOT_FOUND);
    await this.prisma.adTopUp.delete({ where: { id } });
    await this.auditoria.registra(autor, {
      acao: "AD_TOPUP_DELETED",
      entidade: "AdTopUp",
      entidadeId: id,
      antes: { plataforma: recarga.platform, valorCentavos: recarga.amountCents, pagoEm: recarga.paidOn.toISOString().slice(0, 10) },
    });
  }
}

/** A verba como a auditoria mostra: período, valor e nome, sem ids internos. */
function resumoDaVerba(verba: { startsOn: Date; endsOn: Date | null; amountCents: number; label: string | null }) {
  return {
    de: verba.startsOn.toISOString().slice(0, 10),
    ate: verba.endsOn ? verba.endsOn.toISOString().slice(0, 10) : null,
    valorCentavos: verba.amountCents,
    rotulo: verba.label,
  };
}
