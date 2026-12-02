import { ehPrivado, ipDoVisitante, localDosCabecalhos } from "./localizacao-do-clique";

describe("localização do clique", () => {
  it("pega o IP real atrás do Cloudflare e ignora rede local", () => {
    expect(ipDoVisitante({ "cf-connecting-ip": "177.10.20.30", "x-forwarded-for": "1.1.1.1" }, "10.0.0.1")).toBe("177.10.20.30");
    expect(ipDoVisitante({ "x-forwarded-for": "189.4.5.6, 10.0.0.2" }, "10.0.0.1")).toBe("189.4.5.6");
    expect(ipDoVisitante({}, "::ffff:127.0.0.1")).toBeNull();
    expect(ehPrivado("172.20.1.1")).toBe(true);
    expect(ehPrivado("177.10.20.30")).toBe(false);
  });

  it("usa a cidade que a borda já mandou", () => {
    expect(localDosCabecalhos({ "x-vercel-ip-city": "Fortaleza", "x-vercel-ip-country-region": "CE", "x-vercel-ip-country": "BR" })).toEqual({
      cidade: "Fortaleza",
      estado: "CE",
      pais: "BR",
    });
    expect(localDosCabecalhos({ "cf-ipcountry": "XX" })).toEqual({ cidade: null, estado: null, pais: null });
    expect(localDosCabecalhos({})).toBeNull();
  });
});
