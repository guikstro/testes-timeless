import { Injectable, Optional } from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service";
import { fimDoDia, inicioDoDia } from "../common/tempo";
import { buscaCaixaDeEntrada, TETO_DE_CONVERSAS } from "./caixa-de-entrada";
import { FiltroDaCaixa, montaItem } from "./conversation-list";
import { FotosDoContatoService } from "../integrations/whatsapp/fotos-do-contato.service";

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly fotos?: FotosDoContatoService,
  ) {}

  /**
   * A caixa de entrada.
   *
   * O filtro e a ordem vêm do banco, e não de uma filtragem em memória depois
   * de ler: a versão anterior lia as duzentas conversas com atividade mais
   * recente e só então separava as que esperavam resposta, o que escondia
   * exatamente as mais abandonadas — elas têm, por definição, a atividade mais
   * antiga. Ver `caixa-de-entrada.ts`.
   */
  async list(
    organizationId: string,
    opcoes: { status?: FiltroDaCaixa; search?: string; agora?: Date; de?: string; ate?: string } = {},
  ) {
    const agora = opcoes.agora ?? new Date();
    // Um lado só também vale: só `ate` é "as mais antigas", de antes do período.
    const esperaEntre =
      opcoes.de || opcoes.ate
        ? { inicio: opcoes.de ? inicioDoDia(opcoes.de) : undefined, fim: opcoes.ate ? fimDoDia(opcoes.ate) : undefined }
        : undefined;
    const linhas = await buscaCaixaDeEntrada(this.prisma, organizationId, {
      status: opcoes.status,
      search: opcoes.search,
      agora,
      esperaEntre,
    });

    // As primeiras da lista ganham foto em segundo plano; a tela não espera.
    this.fotos?.atualizaEmSegundoPlano(
      organizationId,
      linhas.slice(0, 40).map((l) => ({ id: l.leadId, normalizedPhone: l.normalizedPhone, fotoEm: l.fotoEm })),
    );

    return {
      conversations: linhas.map((linha) => montaItem(linha, agora)),
      total: linhas.length,
      // A tela precisa saber que a lista foi cortada, ou "não encontrei" e
      // "não procurei além daqui" viram a mesma frase para quem lê. Agora o
      // corte é dentro do filtro pedido, que é o que a frase de fato promete.
      truncado: linhas.length === TETO_DE_CONVERSAS,
    };
  }
}
