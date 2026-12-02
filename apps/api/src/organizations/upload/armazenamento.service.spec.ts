import { ArmazenamentoService, configuracaoDoSupabase } from "./armazenamento.service";

describe("configuracaoDoSupabase", () => {
  it("só liga com endereço e chave; bucket padrão uploads", () => {
    expect(configuracaoDoSupabase({})).toBeNull();
    expect(configuracaoDoSupabase({ SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(configuracaoDoSupabase({ SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_KEY: "k" })).toEqual({
      url: "https://x.supabase.co",
      chave: "k",
      bucket: "uploads",
    });
  });
});

describe("ArmazenamentoService com Supabase", () => {
  const ambienteOriginal = { ...process.env };
  let chamadas: { url: string; init?: RequestInit }[];

  beforeEach(() => {
    process.env.SUPABASE_URL = "https://x.supabase.co";
    process.env.SUPABASE_SERVICE_KEY = "chave-de-teste";
    chamadas = [];
    global.fetch = jest.fn(async (url: string | URL | Request, init?: RequestInit) => {
      chamadas.push({ url: String(url), init });
      if (String(url).endsWith("/storage/v1/bucket")) return new Response('{"error":"Duplicate"}', { status: 409 });
      if (init?.method === "POST") return new Response("{}", { status: 200 });
      return new Response(Buffer.from("imagem"), { status: 200 });
    }) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...ambienteOriginal };
  });

  it("grava no bucket com nome sorteado e lê de volta", async () => {
    const servico = new ArmazenamentoService();
    const nome = await servico.guardar({ bytes: Buffer.from("png"), extensao: "png" } as never);
    expect(nome).toMatch(/^[0-9a-f]{32}\.png$/);
    expect(chamadas[1].url).toBe(`https://x.supabase.co/storage/v1/object/uploads/${nome}`);
    expect((chamadas[1].init?.headers as Record<string, string>).Authorization).toBe("Bearer chave-de-teste");

    const lido = await servico.ler(nome);
    expect(lido?.tipo).toBe("image/png");
    expect(lido?.bytes.toString()).toBe("imagem");
  });

  it("recusa nome fora do formato sem chamar a nuvem", async () => {
    const servico = new ArmazenamentoService();
    expect(await servico.ler("../segredo.png")).toBeNull();
    expect(chamadas).toHaveLength(0);
  });
});
