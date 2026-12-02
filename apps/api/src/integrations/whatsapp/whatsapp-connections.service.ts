import { HttpStatus, Injectable, Logger, Optional } from "@nestjs/common";
import { WhatsAppConnection } from "@prisma/client";
import { PrismaService } from "../../common/prisma/prisma.service";
import { EncryptionService } from "../../common/encryption/encryption.service";
import { AppException } from "../../common/exceptions/app-exception";
import { isUniqueConstraintError } from "../../common/utils/is-unique-constraint-error";
import { normalizePhone } from "../../common/utils/normalize-phone";
import { ConnectWhatsAppDto } from "./dto/connect-whatsapp.dto";
import { MotorWhatsApp } from "./motor-whatsapp";
import { NotificationsService } from "../../notifications/notifications.service";
import { OrigemDosLeads } from "@prisma/client";
import { hojeLocal } from "../../common/tempo";

/** A janela da contagem do que ficou fora da regra. */
const DIAS_DA_CONTAGEM = 30;

/** No máximo um aviso de queda por organização neste intervalo. */
const PAUSA_ENTRE_AVISOS_DE_QUEDA_MS = 15 * 60 * 1000;
/**
 * Quanto esperar antes de avisar uma queda. O motor religa sozinho em segundos
 * na maioria das vezes (rede, reinício da API, publicação); avisar na hora
 * mandava e-mail de "desconectado" para uma conexão que já tinha voltado.
 */
export const ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS = 5 * 60 * 1000;

@Injectable()
export class WhatsAppConnectionsService {
  private readonly logger = new Logger(WhatsAppConnectionsService.name);
  /** Quando cada organização foi avisada da última queda, para não repetir o aviso. */
  private readonly ultimoAvisoDeQueda = new Map<string, number>();
  /** Conferências de queda já marcadas, uma por organização. */
  private readonly quedaEmEspera = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly motor: MotorWhatsApp,
    // Opcional: quem monta o serviço sem o módulo de avisos (testes) segue igual.
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async regra(organizationId: string) {
    const desde = new Date(`${hojeLocal()}T00:00:00.000Z`);
    desde.setUTCDate(desde.getUTCDate() - (DIAS_DA_CONTAGEM - 1));

    const [organizacao, fora] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: { origemDosLeads: true },
      }),
      this.prisma.mensagemForaDaRegra.aggregate({
        where: { organizationId, dia: { gte: desde } },
        _sum: { quantidade: true },
      }),
    ]);

    return {
      origemDosLeads: organizacao.origemDosLeads,
      foraDaRegra: { dias: DIAS_DA_CONTAGEM, mensagens: fora._sum.quantidade ?? 0 },
    };
  }

  async mudaRegra(organizationId: string, origemDosLeads: OrigemDosLeads) {
    await this.prisma.organization.update({ where: { id: organizationId }, data: { origemDosLeads } });
    return this.regra(organizationId);
  }

  async getCurrent(organizationId: string) {
    return this.redact(await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } }));
  }

  /**
   * Provider CLOUD_API (Fase 3). Idempotente: conectar de novo (depois de um
   * disconnect, ou para trocar o access token) reusa a mesma linha em vez de
   * criar outra, então conversas/leads existentes nunca ficam órfãos
   * (Seção 88 — reconectar não pode destruir histórico).
   */
  async connect(organizationId: string, dto: ConnectWhatsAppDto) {
    const conflicting = await this.prisma.whatsAppConnection.findUnique({
      where: { phoneNumberId: dto.phoneNumberId },
    });
    if (conflicting && conflicting.organizationId !== organizationId) {
      throw new AppException(
        "PHONE_NUMBER_ALREADY_CONNECTED",
        "Este número já está conectado a outra organização.",
        HttpStatus.CONFLICT,
      );
    }

    const accessTokenEncrypted = dto.accessToken ? this.encryption.encrypt(dto.accessToken) : undefined;

    try {
      const connection = await this.prisma.whatsAppConnection.upsert({
        where: { organizationId },
        create: {
          organizationId,
          provider: "CLOUD_API",
          phoneNumberId: dto.phoneNumberId,
          displayPhoneNumber: dto.displayPhoneNumber,
          accessTokenEncrypted,
          status: "CONNECTED",
        },
        update: {
          provider: "CLOUD_API",
          phoneNumberId: dto.phoneNumberId,
          displayPhoneNumber: dto.displayPhoneNumber,
          // Trocar de provider precisa limpar a chave de roteamento do outro:
          // uma instância órfã da Evolution ainda entregaria webhooks que
          // criariam leads por um caminho que a organização não usa mais.
          instanceName: null,
          ...(accessTokenEncrypted ? { accessTokenEncrypted } : {}),
          status: "CONNECTED",
          connectedAt: new Date(),
          disconnectedAt: null,
        },
      });
      return this.redact(connection);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AppException(
          "PHONE_NUMBER_ALREADY_CONNECTED",
          "Este número já está conectado a outra organização.",
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  /**
   * Provider EVOLUTION (Fase 8). Cria/reusa a instância e devolve o QR Code
   * para a organização ler no celular. O nome da instância é derivado do
   * `organizationId` de propósito: é estável entre reconexões (não vaza
   * instâncias órfãs na Evolution a cada tentativa) e único por construção,
   * o que o torna uma chave de roteamento multi-tenant segura.
   */
  async connectViaQrCode(organizationId: string) {
    const instanceName = this.instanceNameFor(organizationId);

    await this.motor.conecta(instanceName);

    await this.prisma.whatsAppConnection.upsert({
      where: { organizationId },
      create: { organizationId, provider: "EVOLUTION", instanceName, status: "PENDING_QR" },
      update: {
        provider: "EVOLUTION",
        instanceName,
        // Ver a nota simétrica em connect(): a chave do outro provider sai.
        phoneNumberId: null,
        status: "PENDING_QR",
        connectedAt: new Date(),
        disconnectedAt: null,
      },
    });

    return this.getQrCode(organizationId);
  }

  /**
   * QR atual + status. O WhatsApp troca o código a cada ~20s, então a
   * UI chama isto repetidamente enquanto o status for PENDING_QR — e é aqui
   * que a leitura bem-sucedida do QR vira CONNECTED no nosso banco.
   */
  async getQrCode(organizationId: string) {
    const connection = await this.requireEvolutionConnection(organizationId);
    const state = this.motor.estado(connection.instanceName!);

    if (state === "open") {
      const updated = await this.markConnected(connection);
      return { status: updated.status, qrCodeBase64: null, displayPhoneNumber: updated.displayPhoneNumber };
    }

    const qr = await this.motor.qrCode(connection.instanceName!);
    return { status: "PENDING_QR" as const, qrCodeBase64: qr.base64, displayPhoneNumber: null };
  }

  /** Código para conectar pelo número, na conexão por QR já iniciada (ver connectViaQrCode). */
  async codigoDeParear(organizationId: string, telefoneEmDigitos: string): Promise<string> {
    const connection = await this.requireEvolutionConnection(organizationId);
    try {
      return await this.motor.codigoDeParear(connection.instanceName!, telefoneEmDigitos);
    } catch (erro) {
      this.logger.warn(JSON.stringify({ event: "whatsapp_codigo_falhou", organizationId, message: (erro as Error).message }));
      throw new AppException(
        "CODIGO_INDISPONIVEL",
        "O WhatsApp não devolveu o código agora. Espere alguns segundos e tente de novo.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async disconnect(organizationId: string): Promise<void> {
    const existing = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } });
    if (!existing) {
      throw new AppException("NOT_CONNECTED", "Nenhuma conexão de WhatsApp encontrada.", HttpStatus.NOT_FOUND);
    }

    if (existing.provider === "EVOLUTION" && existing.instanceName) {
      // Sem isto o aparelho continuaria pareado e as mensagens seguiriam chegando.
      await this.motor.desconecta(existing.instanceName);
    }

    // Só troca de status — nunca apaga a linha, para a chave de roteamento
    // continuar direcionando eventos atrasados à organização certa e o
    // histórico (conversas/leads) sobreviver a uma futura reconexão.
    await this.prisma.whatsAppConnection.update({
      where: { organizationId },
      data: { status: "DISCONNECTED", disconnectedAt: new Date() },
    });
  }

  /**
   * Chamado pelos eventos de conexão do motor, não pela UI. Devolve a
   * organização quando a conexão acabou de abrir, para quem chama encerrar o
   * que só valia até ali (o link de conexão).
   */
  async syncEvolutionState(instanceName: string, state: "open" | "connecting" | "close"): Promise<string | null> {
    const connection = await this.prisma.whatsAppConnection.findUnique({ where: { instanceName } });
    if (!connection) return null;

    if (state === "open") {
      await this.markConnected(connection);
      return connection.organizationId;
    }

    if (state === "close" && connection.status === "CONNECTED") {
      // A sessão caiu por fora (aparelho desligado, "sair" pelo celular).
      // Vira PENDING_QR, não DISCONNECTED: DISCONNECTED significa "o usuário
      // desligou de propósito" e não deve ser inventado por uma queda.
      await this.prisma.whatsAppConnection.update({
        where: { instanceName },
        data: { status: "PENDING_QR" },
      });
      this.conferirQuedaDepois(instanceName, connection.organizationId);
    }
    return null;
  }

  /**
   * Avisa só se, passada a espera, a conexão ainda não voltou. Uma conferência
   * por organização: novas quedas dentro da espera não marcam outra.
   */
  private conferirQuedaDepois(instanceName: string, organizationId: string): void {
    if (this.quedaEmEspera.has(organizationId)) return;
    const timer = setTimeout(async () => {
      this.quedaEmEspera.delete(organizationId);
      try {
        const atual = await this.prisma.whatsAppConnection.findUnique({ where: { instanceName } });
        if (atual && atual.status !== "CONNECTED" && atual.status !== "DISCONNECTED") await this.avisarQueda(organizationId);
      } catch {
        // conferir é um extra: sem banco agora, a próxima queda confere de novo
      }
    }, ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS);
    timer.unref?.();
    this.quedaEmEspera.set(organizationId, timer);
  }

  /**
   * Sem o WhatsApp, nenhum lead novo entra e o cliente só percebe dias depois.
   * Nunca lança: a queda já foi registrada, o aviso é um extra.
   */
  private async avisarQueda(organizationId: string): Promise<void> {
    // Uma queda costuma vir em rajada (reinício do servidor, reconexão em
    // vários passos): avisar a cada evento enchia a tela e a caixa de e-mail.
    const agora = Date.now();
    const ultimo = this.ultimoAvisoDeQueda.get(organizationId) ?? 0;
    if (agora - ultimo < PAUSA_ENTRE_AVISOS_DE_QUEDA_MS) return;
    this.ultimoAvisoDeQueda.set(organizationId, agora);
    try {
      await this.notifications?.notificar({
        type: "sistema.erro",
        organizationId,
        title: "WhatsApp desconectado",
        body: "A conexão caiu e as conversas novas não estão sendo registradas. Abra Integrações e leia o QR Code de novo.",
      });
    } catch {
      // o aviso não pode derrubar o tratamento do evento
    }
  }

  private async markConnected(connection: WhatsAppConnection): Promise<WhatsAppConnection> {
    const rawNumber = this.motor.numeroConectado(connection.instanceName!);

    return this.prisma.whatsAppConnection.update({
      where: { id: connection.id },
      data: {
        status: "CONNECTED",
        disconnectedAt: null,
        ...(rawNumber ? { displayPhoneNumber: normalizePhone(rawNumber) } : {}),
      },
    });
  }

  private async requireEvolutionConnection(organizationId: string): Promise<WhatsAppConnection> {
    const connection = await this.prisma.whatsAppConnection.findUnique({ where: { organizationId } });
    if (!connection || connection.provider !== "EVOLUTION" || !connection.instanceName) {
      throw new AppException(
        "NOT_CONNECTED",
        "Nenhuma conexão por QR Code encontrada. Inicie a conexão primeiro.",
        HttpStatus.NOT_FOUND,
      );
    }
    return connection;
  }

  private instanceNameFor(organizationId: string): string {
    return `org-${organizationId}`;
  }

  private redact<T extends { accessTokenEncrypted: string | null } | null>(
    connection: T,
  ): (Omit<NonNullable<T>, "accessTokenEncrypted"> & { hasAccessToken: boolean }) | null {
    if (!connection) return null;
    const { accessTokenEncrypted, ...rest } = connection;
    return { ...rest, hasAccessToken: Boolean(accessTokenEncrypted) };
  }
}
