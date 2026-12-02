import { NotificationsService } from "../../notifications/notifications.service";
import { Prisma } from "@prisma/client";
import { ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS, WhatsAppConnectionsService } from "./whatsapp-connections.service";
import { PrismaService } from "../../common/prisma/prisma.service";
import { EncryptionService } from "../../common/encryption/encryption.service";
import { MotorWhatsApp } from "./motor-whatsapp";
import { AppException } from "../../common/exceptions/app-exception";

function uniqueConstraintError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" });
}

describe("WhatsAppConnectionsService", () => {
  function buildService() {
    const prisma = {
      whatsAppConnection: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]), upsert: jest.fn(), update: jest.fn() },
    };
    const encryption = {
      encrypt: jest.fn((value: string) => `encrypted(${value})`),
      decrypt: jest.fn(),
    };
    const motor = {
      conecta: jest.fn(),
      estado: jest.fn().mockReturnValue("connecting"),
      qrCode: jest.fn().mockResolvedValue({ base64: "data:image/png;base64,QR", code: "code" }),
      numeroConectado: jest.fn().mockReturnValue(null),
      desconecta: jest.fn(),
    };
    const service = new WhatsAppConnectionsService(
      prisma as unknown as PrismaService,
      encryption as unknown as EncryptionService,
      motor as unknown as MotorWhatsApp,
    );
    return { service, prisma, encryption, motor };
  }

  it("never returns the encrypted access token — only whether one is set", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue({
      id: "conn-1",
      organizationId: "org-1",
      phoneNumberId: "phone-1",
      accessTokenEncrypted: "iv:tag:ciphertext",
    });

    const result = await service.getCurrent("org-1");

    expect(result).not.toHaveProperty("accessTokenEncrypted");
    expect(result).toMatchObject({ hasAccessToken: true });
  });

  it("encrypts the access token before persisting it", async () => {
    const { service, prisma, encryption } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue(null);
    prisma.whatsAppConnection.upsert.mockResolvedValue({
      id: "conn-1",
      organizationId: "org-1",
      accessTokenEncrypted: "encrypted(system-user-token)",
    });

    await service.connect("org-1", {
      phoneNumberId: "phone-1",
      displayPhoneNumber: "+55 85 90000-0000",
      accessToken: "system-user-token",
    });

    expect(encryption.encrypt).toHaveBeenCalledWith("system-user-token");
    expect(prisma.whatsAppConnection.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: "org-1" },
        create: expect.objectContaining({ accessTokenEncrypted: "encrypted(system-user-token)" }),
      }),
    );
  });

  it("rejects connecting a phone_number_id already claimed by a different organization", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue({ organizationId: "org-OTHER", phoneNumberId: "phone-1" });

    await expect(
      service.connect("org-1", { phoneNumberId: "phone-1", displayPhoneNumber: "+55 85 90000-0000" }),
    ).rejects.toMatchObject({ response: { code: "PHONE_NUMBER_ALREADY_CONNECTED" } });

    expect(prisma.whatsAppConnection.upsert).not.toHaveBeenCalled();
  });

  it("translates a race-condition unique violation on phone_number_id into the same clean conflict", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue(null);
    prisma.whatsAppConnection.upsert.mockRejectedValue(uniqueConstraintError());

    await expect(
      service.connect("org-1", { phoneNumberId: "phone-1", displayPhoneNumber: "+55 85 90000-0000" }),
    ).rejects.toMatchObject({ response: { code: "PHONE_NUMBER_ALREADY_CONNECTED" } });
  });

  it("reconnecting reuses the same connection row (upsert), never creating a second one", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue({ organizationId: "org-1", phoneNumberId: "phone-1" });
    prisma.whatsAppConnection.upsert.mockResolvedValue({ id: "conn-1", organizationId: "org-1" });

    await service.connect("org-1", { phoneNumberId: "phone-1", displayPhoneNumber: "+55 85 90000-0000" });

    expect(prisma.whatsAppConnection.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: "org-1" } }),
    );
  });

  it("disconnect flips status without deleting the connection row", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue({ organizationId: "org-1" });

    await service.disconnect("org-1");

    expect(prisma.whatsAppConnection.update).toHaveBeenCalledWith({
      where: { organizationId: "org-1" },
      data: { status: "DISCONNECTED", disconnectedAt: expect.any(Date) },
    });
  });

  it("throws when trying to disconnect an organization with no connection", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue(null);

    await expect(service.disconnect("org-1")).rejects.toThrow(AppException);
  });
  it("desconectar por QR Code desliga o aparelho no motor", async () => {
    const { service, prisma, motor } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue({ organizationId: "org-1", provider: "EVOLUTION", instanceName: "org-org-1" });

    await service.disconnect("org-1");

    expect(motor.desconecta).toHaveBeenCalledWith("org-org-1");
  });
});

describe("WhatsAppConnectionsService — aviso de queda", () => {
  function montar(statusDepois: string) {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({ id: "c1", organizationId: "org-1", instanceName: "inst-1", status: "CONNECTED" })
      .mockResolvedValue({ id: "c1", organizationId: "org-1", instanceName: "inst-1", status: statusDepois });
    const prisma = { whatsAppConnection: { findUnique, update: jest.fn().mockResolvedValue({}) } };
    const notifications = { notificar: jest.fn().mockResolvedValue(undefined) };
    const service = new WhatsAppConnectionsService(
      prisma as unknown as PrismaService,
      {} as unknown as EncryptionService,
      {} as unknown as MotorWhatsApp,
      notifications as unknown as NotificationsService,
    );
    return { prisma, notifications, service };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("avisa quando a conexão cai e continua fora depois da espera", async () => {
    const { prisma, notifications, service } = montar("PENDING_QR");

    await service.syncEvolutionState("inst-1", "close");
    expect(prisma.whatsAppConnection.update).toHaveBeenCalledWith({ where: { instanceName: "inst-1" }, data: { status: "PENDING_QR" } });
    expect(notifications.notificar).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS);
    expect(notifications.notificar).toHaveBeenCalledWith(expect.objectContaining({ type: "sistema.erro", organizationId: "org-1", title: "WhatsApp desconectado" }));
  });

  it("não avisa quando a conexão volta sozinha dentro da espera (o e-mail falso)", async () => {
    const { notifications, service } = montar("CONNECTED");

    await service.syncEvolutionState("inst-1", "close");
    await jest.advanceTimersByTimeAsync(ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS);

    expect(notifications.notificar).not.toHaveBeenCalled();
  });

  it("várias quedas seguidas geram uma conferência e um aviso só", async () => {
    const { notifications, service } = montar("PENDING_QR");
    // depois da primeira queda o status já não é CONNECTED: as seguintes não marcam nada
    await service.syncEvolutionState("inst-1", "close");
    await service.syncEvolutionState("inst-1", "close");
    await jest.advanceTimersByTimeAsync(ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS);
    expect(notifications.notificar).toHaveBeenCalledTimes(1);
  });

  it("não avisa quando a conexão já não estava ativa", async () => {
    const prisma = {
      whatsAppConnection: {
        findUnique: jest.fn().mockResolvedValue({ id: "c1", organizationId: "org-1", instanceName: "inst-1", status: "PENDING_QR" }),
        update: jest.fn(),
      },
    };
    const notifications = { notificar: jest.fn() };
    const service = new WhatsAppConnectionsService(
      prisma as unknown as PrismaService,
      {} as unknown as EncryptionService,
      {} as unknown as MotorWhatsApp,
      notifications as unknown as NotificationsService,
    );

    await service.syncEvolutionState("inst-1", "close");
    await jest.advanceTimersByTimeAsync(ESPERA_ANTES_DO_AVISO_DE_QUEDA_MS);

    expect(notifications.notificar).not.toHaveBeenCalled();
  });
});
