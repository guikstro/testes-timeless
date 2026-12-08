import { HttpStatus, Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { AppException } from "../../common/exceptions/app-exception";
import { enderecoPublico } from "../../common/configuracao/ambiente";
import { ArmazenamentoService } from "../upload/armazenamento.service";
import { validaImagem } from "../upload/imagem-enviada";

export const TEMAS = ["claro", "escuro", "sistema"] as const;
export type Tema = (typeof TEMAS)[number];

/**
 * O que é de cada pessoa, e não do cliente: a foto de perfil e o tema.
 * Vale em qualquer aparelho em que ela entrar.
 */
@Injectable()
export class ContaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  /** O nome que aparece no menu, na equipe e nas notas. O e-mail troca em Segurança, com confirmação. */
  async salvaNome(userId: string, nome: string) {
    return this.prisma.user.update({ where: { id: userId }, data: { name: nome }, select: { name: true } });
  }

  async salvaTema(userId: string, tema: Tema) {
    return this.prisma.user.update({ where: { id: userId }, data: { tema }, select: { tema: true } });
  }

  /** Mesma ordem da logo: grava o novo, aponta o banco, e só então apaga o antigo. */
  async enviaFoto(userId: string, arquivo: string) {
    const resultado = validaImagem(arquivo);
    if (!resultado.ok) {
      throw new AppException(
        "IMAGEM_INVALIDA",
        "Envie uma imagem PNG, JPEG ou WebP de até 2 MB.",
        HttpStatus.BAD_REQUEST,
      );
    }
    const atual = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    const nome = await this.armazenamento.guardar(resultado.imagem);
    const salvo = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: `${enderecoPublico()}/uploads/${nome}` },
      select: { avatarUrl: true },
    });
    await this.armazenamento.apagarPelaUrl(atual?.avatarUrl ?? null);
    return salvo;
  }

  async removeFoto(userId: string) {
    const atual = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } });
    await this.armazenamento.apagarPelaUrl(atual?.avatarUrl ?? null);
    return { avatarUrl: null };
  }
}
