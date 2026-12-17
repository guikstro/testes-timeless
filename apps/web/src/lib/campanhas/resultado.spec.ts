import { NumerosDaCampanha, objetivoDoTrabalho, poucosDados, resultadoDaCampanha } from "./resultado";

const base: NumerosDaCampanha = {
  plataforma: "META",
  gastoCentavos: 40_000,
  impressoes: 12_000,
  cliques: 300,
  visualizacoesDeVideo: null,
  conversasNaPlataforma: null,
  leads: 0,
  vendas: 0,
  receitaCentavos: 0,
  vendasSemValor: 0,
  diasAtivos: 20,
};

describe("objetivoDoTrabalho", () => {
  it("separa vendas, presença local e audiência", () => {
    expect(objetivoDoTrabalho("cliente")).toBe("vendas");
    expect(objetivoDoTrabalho("whatsapp")).toBe("vendas");
    expect(objetivoDoTrabalho("loja")).toBe("local");
    expect(objetivoDoTrabalho("visto")).toBe("audiencia");
  });
});

describe("resultadoDaCampanha", () => {
  it("vendas: mostra a venda confirmada, a receita e o custo por venda", () => {
    const r = resultadoDaCampanha("vendas", { ...base, leads: 6, vendas: 2, receitaCentavos: 80_000 }, { medido: true });
    expect(r.valor).toBe(2);
    expect(r.unidade).toEqual(["venda", "vendas"]);
    expect(r.detalhe).toContain("em receita atribuída");
    expect(r.custoCentavos).toBe(20_000);
    expect(r.conclusao?.tom).toBe("bom");
  });

  it("vendas sem o WhatsApp recebendo: só o que a plataforma contou, sem conclusão", () => {
    const r = resultadoDaCampanha("vendas", { ...base, conversasNaPlataforma: 14 }, { medido: false });
    expect(r.valor).toBe(14);
    expect(r.unidade[1]).toBe("conversas iniciadas");
    expect(r.detalhe).toBe("Contado pela Meta");
    expect(r.conclusao).toBeNull();
  });

  it("campanha recente não é chamada de ruim: o que falta é amostra", () => {
    const r = resultadoDaCampanha("vendas", { ...base, diasAtivos: 2 }, { medido: true });
    expect(r.conclusao).toEqual({ texto: "Poucos dados (0 conversas). Avalie em 1 dia.", tom: "neutro" });
    expect(r.atencao).toBe(0);
  });

  it("poucos dados diz quantas conversas e, quando falta só tempo, quando avaliar", () => {
    expect(poucosDados({ ...base, leads: 8, diasAtivos: 1 })).toBe("Poucos dados (8 conversas). Avalie em 2 dias.");
    expect(poucosDados({ ...base, leads: 1, gastoCentavos: 1_000, diasAtivos: 1 })).toBe("Poucos dados (1 conversa).");
  });

  it("conversa aberta que não chegou como contato aponta para o rastreio, como atenção", () => {
    const r = resultadoDaCampanha("vendas", { ...base, conversasNaPlataforma: 9 }, { medido: true });
    expect(r.conclusao?.tom).toBe("atencao");
  });

  it("gasto maduro sem contato e sem conversa é o que pede atenção primeiro", () => {
    const r = resultadoDaCampanha("vendas", base, { medido: true });
    expect(r.conclusao).toEqual({ texto: "Investindo sem gerar conversa", tom: "ruim" });
    expect(r.atencao).toBe(3);
  });

  it("presença local: não soma rota com ligação", () => {
    const r = resultadoDaCampanha("local", { ...base, plataforma: "GOOGLE" }, { medido: true, loja: { rotas: 14, ligacoes: 3 } });
    expect(r.valor).toBe(14);
    expect(r.unidade[1]).toBe("pedidos de rota");
    expect(r.detalhe).toContain("3 cliques para ligar");
    expect(r.detalhe).toContain("Visitas à loja não medidas");
  });

  it("campanha parada não promete prazo para avaliar", () => {
    const r = resultadoDaCampanha("vendas", { ...base, diasAtivos: 2 }, { medido: true, parada: true });
    expect(r.conclusao).toEqual({ texto: "Poucos dados (0 conversas).", tom: "neutro" });
  });

  it("presença local com pouca amostra conta rotas e ligações, não conversas", () => {
    const n = { ...base, plataforma: "GOOGLE", gastoCentavos: 7_400, diasAtivos: 2 };
    const ativa = resultadoDaCampanha("local", n, { medido: true, loja: { rotas: 0, ligacoes: 0 } });
    expect(ativa.conclusao?.texto).toBe("Poucos dados (0 pedidos de rota). Avalie em 1 dia.");
    const arquivada = resultadoDaCampanha("local", n, { medido: true, loja: { rotas: 0, ligacoes: 0 }, parada: true });
    expect(arquivada.conclusao?.texto).toBe("Poucos dados (0 pedidos de rota).");
    const comLigacao = resultadoDaCampanha("local", n, { medido: true, loja: { rotas: 0, ligacoes: 1 }, parada: true });
    expect(comLigacao.conclusao?.texto).toBe("Poucos dados (1 clique para ligar).");
  });

  it("presença local sem medida não vira zero", () => {
    const r = resultadoDaCampanha("local", base, { medido: true, loja: null });
    expect(r.valor).toBeNull();
  });

  it("audiência: visualizações com a fonte, e nunca julgada por venda", () => {
    const r = resultadoDaCampanha("audiencia", { ...base, visualizacoesDeVideo: 4_800 }, { medido: true });
    expect(r.valor).toBe(4_800);
    expect(r.unidade[1]).toBe("visualizações");
    expect(r.conclusao).toBeNull();
  });
});
