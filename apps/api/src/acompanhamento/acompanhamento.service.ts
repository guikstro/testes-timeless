import { HttpStatus, Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service";
import { AppException } from "../common/exceptions/app-exception";

export const TRILHAS = ["TRAFEGO", "SITE", "INSTAGRAM"] as const;
export const TIPOS = ["NOTA", "ENTREGA", "POST"] as const;
export const SITUACOES = ["PRONTO", "ANDAMENTO", "AGUARDANDO_CLIENTE", "AGENDADO", "NO_AR"] as const;

export type Trilha = (typeof TRILHAS)[number];
export type TipoDoRegistro = (typeof TIPOS)[number];
export type Situacao = (typeof SITUACOES)[number];

export interface RegistroInformado {
  trilha: Trilha;
  tipo: TipoDoRegistro;
  titulo?: string | null;
  texto: string;
  situacao?: Situacao | null;
  link?: string | null;
  /** AAAA-MM-DD */
  data: string;
}

const CAMPOS = {
  id: true,
  trilha: true,
  tipo: true,
  titulo: true,
  texto: true,
  situacao: true,
  link: true,
  data: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Uma data AAAA-MM-DD válida, ou nada. */
export function dataValida(texto: string | undefined | null): Date | null {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
  const data = new Date(`${texto}T00:00:00.000Z`);
  return Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== texto ? null : data;
}

/** Só endereços http(s); o resto vira erro, para não guardar link que não abre. */
export function linkValido(texto: string | undefined | null): string | null {
  const limpo = texto?.trim();
  if (!limpo) return null;
  try {
    const url = new URL(limpo);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** O que a combinação de trilha e tipo permite: nota em qualquer trilha, entrega no site, post no Instagram. */
export function combinacaoValida(trilha: Trilha, tipo: TipoDoRegistro): boolean {
  if (tipo === "NOTA") return true;
  if (tipo === "ENTREGA") return trilha === "SITE";
  return trilha === "INSTAGRAM";
}

@Injectable()
export class AcompanhamentoService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * O período pedido, mais o que está aguardando o cliente desde antes: o que
   * depende dele não pode sumir só porque a semana virou.
   */
  async lista(organizationId: string, de: string | undefined, ate: string | undefined) {
    const fim = dataValida(ate) ?? new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
    const inicio = dataValida(de) ?? new Date(fim.getTime() - 6 * 86_400_000);
    if (inicio > fim) throw new AppException("VALIDATION_ERROR", "O início vem depois do fim.", HttpStatus.BAD_REQUEST);

    const [registros, aguardando] = await Promise.all([
      this.prisma.registroDeAcompanhamento.findMany({
        where: { organizationId, deletedAt: null, data: { gte: inicio, lte: fim } },
        orderBy: [{ data: "desc" }, { createdAt: "desc" }],
        select: CAMPOS,
        take: 200,
      }),
      this.prisma.registroDeAcompanhamento.findMany({
        where: { organizationId, deletedAt: null, situacao: "AGUARDANDO_CLIENTE" },
        orderBy: { data: "asc" },
        select: CAMPOS,
        take: 20,
      }),
    ]);
    return {
      de: inicio.toISOString().slice(0, 10),
      ate: fim.toISOString().slice(0, 10),
      registros: registros.map(paraTela),
      aguardando: aguardando.map(paraTela),
    };
  }

  async cria(organizationId: string, autorId: string, dados: RegistroInformado) {
    const limpo = valida(dados);
    const registro = await this.prisma.registroDeAcompanhamento.create({
      data: { organizationId, autorId, ...limpo },
      select: CAMPOS,
    });
    return paraTela(registro);
  }

  async altera(organizationId: string, id: string, dados: RegistroInformado) {
    await this.existe(organizationId, id);
    const registro = await this.prisma.registroDeAcompanhamento.update({ where: { id }, data: valida(dados), select: CAMPOS });
    return paraTela(registro);
  }

  async remove(organizationId: string, id: string) {
    await this.existe(organizationId, id);
    await this.prisma.registroDeAcompanhamento.update({ where: { id }, data: { deletedAt: new Date() } });
    return { ok: true };
  }

  private async existe(organizationId: string, id: string) {
    const achado = await this.prisma.registroDeAcompanhamento.findFirst({ where: { id, organizationId, deletedAt: null }, select: { id: true } });
    if (!achado) throw new AppException("NOT_FOUND", "Registro não encontrado.", HttpStatus.NOT_FOUND);
  }
}

function valida(dados: RegistroInformado) {
  const erro = (mensagem: string) => new AppException("VALIDATION_ERROR", mensagem, HttpStatus.BAD_REQUEST);
  if (!TRILHAS.includes(dados.trilha)) throw erro("Escolha a trilha.");
  if (!TIPOS.includes(dados.tipo)) throw erro("Escolha o tipo.");
  if (!combinacaoValida(dados.trilha, dados.tipo)) throw erro("Entrega é do site e post é do Instagram.");
  const texto = dados.texto?.trim().slice(0, 1200);
  if (!texto) throw erro("Escreva o que foi feito.");
  const titulo = dados.titulo?.trim().slice(0, 140) || null;
  if (dados.tipo !== "NOTA" && !titulo) throw erro("Dê um título à entrega ou ao post.");
  const data = dataValida(dados.data);
  if (!data) throw erro("Data inválida.");
  const situacao = dados.tipo === "NOTA" ? null : (dados.situacao ?? null);
  if (situacao && !SITUACOES.includes(situacao)) throw erro("Situação inválida.");
  const link = dados.link?.trim() ? linkValido(dados.link) : null;
  if (dados.link?.trim() && !link) throw erro("O link precisa começar com https://.");
  return { trilha: dados.trilha, tipo: dados.tipo, titulo, texto, situacao, link, data };
}

function paraTela<T extends { data: Date }>(registro: T) {
  return { ...registro, data: registro.data.toISOString().slice(0, 10) };
}
