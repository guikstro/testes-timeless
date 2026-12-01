import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CODIGO_PELO_LINK, LINK_PUBLICO } from "../../common/throttling/limites";
import { CodigoPeloLinkDto } from "./dto/codigo-pelo-link.dto";
import { LinkDeConexaoService } from "./link-de-conexao.service";

/**
 * A página que o cliente abre pelo link, sem login. Quem autentica é o token
 * do link: ele só inicia e consulta o QR, e nada além disso.
 */
@Controller("publico/whatsapp")
export class LinkPublicoController {
  constructor(private readonly links: LinkDeConexaoService) {}

  @Get(":token")
  @Throttle({ default: LINK_PUBLICO })
  situacao(@Param("token") token: string) {
    return this.links.situacao(token);
  }

  /**
   * Código para conectar pelo número de telefone, para quem abriu o link no
   * próprio celular e não tem como ler o QR. Limite mais curto que a consulta:
   * cada pedido gera um código novo no WhatsApp.
   */
  @Post(":token/codigo")
  @HttpCode(200)
  @Throttle({ default: CODIGO_PELO_LINK })
  codigo(@Param("token") token: string, @Body() corpo: CodigoPeloLinkDto) {
    return this.links.codigoPeloLink(token, corpo.telefone);
  }
}
