import { Controller, Get, NotFoundException, Param, ParseUUIDPipe } from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service";

/**
 * A marca de um cliente para a tela de entrada: nome, logo, cor e estilo.
 * Pública porque quem ainda não entrou precisa vê-la; só devolve o que já
 * aparece no relatório impresso, nada de dado da operação. O id é um UUID,
 * então não dá para listar clientes por tentativa.
 */
@Controller("publico/marca")
export class MarcaPublicaController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * O mesmo, pelo apelido do cliente: o link curto `/entrar/<apelido>`.
   * O apelido sai do nome, então pode ser adivinhado; por isso devolve só o
   * que a tela de entrada já mostra a qualquer um, e nada da operação.
   */
  @Get("endereco/:slug")
  async lePeloApelido(@Param("slug") slug: string) {
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new NotFoundException();
    const org = await this.prisma.organization.findFirst({
      where: { slug, deletedAt: null },
      select: { name: true, logoUrl: true, brandColor: true, estilo: true },
    });
    if (!org) throw new NotFoundException();
    return { nome: org.name, logoUrl: org.logoUrl, brandColor: org.brandColor, estilo: org.estilo };
  }

  @Get(":id")
  async le(@Param("id", ParseUUIDPipe) id: string) {
    const org = await this.prisma.organization.findFirst({
      where: { id, deletedAt: null },
      select: { name: true, logoUrl: true, brandColor: true, estilo: true },
    });
    if (!org) throw new NotFoundException();
    return { nome: org.name, logoUrl: org.logoUrl, brandColor: org.brandColor, estilo: org.estilo };
  }
}
