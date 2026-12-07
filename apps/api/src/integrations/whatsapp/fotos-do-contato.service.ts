import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { MotorWhatsApp } from "./motor-whatsapp";

/** O endereço da foto que o WhatsApp devolve expira; três dias fica antes disso. */
export const VALIDADE_DA_FOTO_MS = 3 * 24 * 60 * 60 * 1000;
/** Por pedido de tela. O resto entra na próxima vez que a lista for aberta. */
const POR_VEZ = 15;

/** Se a foto deste contato precisa ser buscada de novo. Sem `fotoEm`, nunca foi. */
export function fotoVencida(fotoEm: Date | null, agora = new Date()): boolean {
  return !fotoEm || agora.getTime() - fotoEm.getTime() > VALIDADE_DA_FOTO_MS;
}

/**
 * Fotos de perfil do WhatsApp para as listas de Conversas e do Kanban.
 *
 * Busca em segundo plano, nunca no caminho da resposta: a lista sai na hora
 * com as iniciais e a foto aparece na próxima atualização. Só leitura no
 * WhatsApp, e só na conexão por QR Code, que é a que tem o motor aqui dentro.
 */
@Injectable()
export class FotosDoContatoService {
  private readonly logger = new Logger(FotosDoContatoService.name);
  private readonly buscando = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly motor: MotorWhatsApp,
  ) {}

  /** Dispara a busca para os contatos sem foto ou com foto vencida. Não espera. */
  atualizaEmSegundoPlano(organizationId: string, leads: { id: string; normalizedPhone: string; fotoEm: Date | null }[]): void {
    const pendentes = leads.filter((lead) => fotoVencida(lead.fotoEm) && !this.buscando.has(lead.id)).slice(0, POR_VEZ);
    if (!pendentes.length) return;
    for (const lead of pendentes) this.buscando.add(lead.id);
    void this.busca(organizationId, pendentes)
      .catch((erro: Error) => this.logger.warn(JSON.stringify({ event: "foto_do_contato_falhou", erro: erro.message })))
      .finally(() => pendentes.forEach((lead) => this.buscando.delete(lead.id)));
  }

  private async busca(organizationId: string, leads: { id: string; normalizedPhone: string }[]): Promise<void> {
    const conexao = await this.prisma.whatsAppConnection.findUnique({
      where: { organizationId },
      select: { provider: true, instanceName: true, status: true },
    });
    if (conexao?.provider !== "EVOLUTION" || !conexao.instanceName || conexao.status !== "CONNECTED") return;
    if (this.motor.estado(conexao.instanceName) !== "open") return;

    for (const lead of leads) {
      const digitos = lead.normalizedPhone.replace(/\D/g, "");
      const url = await this.motor.fotoDoPerfil(conexao.instanceName, digitos);
      // Grava mesmo sem foto: assim o contato sem foto não é perguntado de novo a cada lista.
      await this.prisma.lead.update({ where: { id: lead.id }, data: { fotoUrl: url, fotoEm: new Date() } });
    }
  }
}
