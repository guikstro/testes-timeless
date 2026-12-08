import "./test-env";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/common/prisma/prisma.service";
import { HttpExceptionFilter } from "../src/common/filters/http-exception.filter";

function lerToken(token: string): { sub: string; organizationId: string } {
  return JSON.parse(Buffer.from(token.split(".")[1], "base64").toString("utf8"));
}

interface Conquista {
  chave: string;
  feito: number;
  total: number;
  liberada: boolean;
  nova: boolean;
}

/**
 * A Sky com o banco de verdade: as metas lidas dos dados da conta (respostas
 * no WhatsApp, links, venda, dias de uso), a peça ganha gravada, e o PATCH
 * recusando a peça trancada. Outra conta não enxerga nada desta.
 */
describe("Sky (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let tokenOutra: string;
  let orgId: string;
  const agora = new Date();

  const api = () => request(app.getHttpServer());
  const conquistas = async (t = token) =>
    (await api().get("/api/sky/conquistas").set("Authorization", `Bearer ${t}`).expect(200)).body as {
      conquistas: Conquista[];
      liberadas: number;
      total: number;
    };
  const de = (lista: Conquista[], chave: string) => lista.find((c) => c.chave === chave)!;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    app.setGlobalPrefix("api");
    await app.init();

    prisma = moduleRef.get(PrismaService);
    await prisma.organization.deleteMany({ where: { name: { contains: "Sky E2E" } } });
    await prisma.user.deleteMany({ where: { email: { contains: "sky-e2e" } } });

    const conta = await api()
      .post("/api/auth/register")
      .send({ name: "Ana", email: "ana@sky-e2e.local", password: "password123", organizationName: "Sky E2E Org" })
      .expect(201);
    token = conta.body.accessToken;
    orgId = lerToken(token).organizationId;

    const outra = await api()
      .post("/api/auth/register")
      .send({ name: "Bia", email: "bia@sky-e2e.local", password: "password123", organizationName: "Sky E2E Outra" })
      .expect(201);
    tokenOutra = outra.body.accessToken;

    // Três contatos respondidos: um em 30 segundos, um em 10 minutos, um em 2 horas.
    const whatsapp = await prisma.whatsAppConnection.create({
      data: { organizationId: orgId, provider: "CLOUD_API", phoneNumberId: `sky-e2e-${Date.now()}` },
    });
    const respostas = [30, 600, 7200];
    for (const [i, segundos] of respostas.entries()) {
      const lead = await prisma.lead.create({
        data: {
          organizationId: orgId,
          normalizedPhone: `+55859870000${i}`,
          rawPhone: `55859870000${i}`,
          firstContactAt: agora,
          lastContactAt: agora,
          // O primeiro virou venda.
          ...(i === 0 ? { status: "WON" as const, wonAt: agora } : {}),
        },
      });
      const conversa = await prisma.conversation.create({
        data: { organizationId: orgId, leadId: lead.id, whatsappConnectionId: whatsapp.id },
      });
      const chegou = new Date(agora.getTime() - 3 * 3600_000);
      await prisma.message.createMany({
        data: [
          { conversationId: conversa.id, direction: "INBOUND", type: "TEXT", text: "Oi", timestamp: chegou },
          {
            conversationId: conversa.id,
            direction: "OUTBOUND",
            type: "TEXT",
            text: "Olá",
            timestamp: new Date(chegou.getTime() + segundos * 1000),
            outboundStatus: "SENT",
          },
        ],
      });
    }

    // Três links rastreáveis: o Boné.
    for (const n of [1, 2, 3]) {
      await prisma.trackingLink.create({
        data: { organizationId: orgId, name: `Link ${n}`, code: `sky-e2e-${n}-${Date.now()}`, destinationUrl: "https://example.com" },
      });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it("começa com a Sky padrão e marca o dia de uso", async () => {
    const r = await api().get("/api/sky").set("Authorization", `Bearer ${token}`).expect(200);
    expect(r.body.personalizacao).toMatchObject({ cor: "ceu", olhos: "atenta", acessorio: "nenhum", nome: "Sky", tom: "direta" });
    expect(await prisma.diaDeUso.count({ where: { organizationId: orgId } })).toBe(1);
  });

  it("calcula as metas com os dados da conta", async () => {
    const { conquistas: lista, total } = await conquistas();
    expect(total).toBe(17);
    // Respondidos em até 15 minutos: 2 de 50. Em menos de 1 minuto: as Bochechas.
    expect(de(lista, "cor:aurora")).toMatchObject({ feito: 2, total: 50, liberada: false });
    expect(de(lista, "bochechas:sim")).toMatchObject({ liberada: true, nova: true });
    expect(de(lista, "acessorio:bone")).toMatchObject({ feito: 3, liberada: true });
    expect(de(lista, "cor:sol")).toMatchObject({ liberada: true });
    expect(de(lista, "acessorio:coroa")).toMatchObject({ feito: 1, total: 10, liberada: false });
    // Três conversas respondidas no mesmo dia: 3 de 10.
    expect(de(lista, "olhos:feliz")).toMatchObject({ feito: 3, liberada: false });
    // Um dia de uso (hoje, pelo GET /sky).
    expect(de(lista, "cor:nuvem")).toMatchObject({ feito: 1, total: 7, liberada: false });
    // O card do mês ainda não foi baixado.
    expect(de(lista, "acessorio:oculos")).toMatchObject({ feito: 0, liberada: false });
  });

  it("o card do mês baixado libera os Óculos", async () => {
    await api().post("/api/sky/registro").set("Authorization", `Bearer ${token}`).send({ evento: "card-do-mes" }).expect(204);
    await api().post("/api/sky/registro").set("Authorization", `Bearer ${token}`).send({ evento: "outro" }).expect(400);
    expect(de((await conquistas()).conquistas, "acessorio:oculos")).toMatchObject({ liberada: true });
  });

  it("recusa peça trancada e aceita a ganha", async () => {
    const recusa = await api().patch("/api/sky").set("Authorization", `Bearer ${token}`).send({ cor: "noite" }).expect(403);
    expect(recusa.body.code ?? recusa.body.error?.code).toBe("PECA_TRANCADA");
    await api().patch("/api/sky").set("Authorization", `Bearer ${token}`).send({ olhos: "feliz" }).expect(403);
    await api().patch("/api/sky").set("Authorization", `Bearer ${token}`).send({ cor: "rosa" }).expect(400);

    const aceita = await api()
      .patch("/api/sky")
      .set("Authorization", `Bearer ${token}`)
      .send({ cor: "sol", acessorio: "bone", bochechas: true, nome: "Nuvi", tom: "detalhada", tratamento: "Dra. Ana" })
      .expect(200);
    expect(aceita.body.personalizacao).toMatchObject({ cor: "sol", acessorio: "bone", bochechas: true, nome: "Nuvi" });

    const lida = await api().get("/api/sky").set("Authorization", `Bearer ${token}`).expect(200);
    expect(lida.body.personalizacao).toMatchObject({ cor: "sol", acessorio: "bone", tratamento: "Dra. Ana", tom: "detalhada" });
    expect(lida.body.avisos.map((a: { chave: string }) => a.chave)).toEqual(
      expect.arrayContaining(["acessorio:bone", "bochechas:sim", "cor:sol", "acessorio:oculos"]),
    );
  });

  it("aviso visto some", async () => {
    await api().post("/api/sky/avisos-vistos").set("Authorization", `Bearer ${token}`).expect(204);
    const lida = await api().get("/api/sky").set("Authorization", `Bearer ${token}`).expect(200);
    expect(lida.body.avisos).toEqual([]);
  });

  it("a outra conta não herda nada desta", async () => {
    const lida = await api().get("/api/sky").set("Authorization", `Bearer ${tokenOutra}`).expect(200);
    expect(lida.body.personalizacao).toMatchObject({ cor: "ceu", nome: "Sky" });
    const { conquistas: lista } = await conquistas(tokenOutra);
    expect(lista.filter((c) => c.liberada).map((c) => c.chave)).toEqual(
      // Dezembro libera o Gorro só no mês dele; o resto depende de dado da própria conta.
      new Date().getMonth() === 11 ? ["acessorio:gorro"] : [],
    );
    await api().patch("/api/sky").set("Authorization", `Bearer ${tokenOutra}`).send({ cor: "sol" }).expect(403);
  });
});
