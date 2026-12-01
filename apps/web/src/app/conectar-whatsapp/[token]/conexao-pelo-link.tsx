"use client";

/* eslint-disable @next/next/no-img-element -- o QR vem como data URI, não é um asset que o next/image otimize. */
import { useEffect, useState } from "react";
import { MolduraDeAutenticacao } from "@/components/moldura-de-autenticacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** O WhatsApp troca o QR a cada ~20 s; consultar a cada 5 s mantém um código válido na tela. */
const CONSULTA_A_CADA_MS = 5000;

type Situacao =
  | { fase: "carregando" }
  | { fase: "qr"; organizacao: string; qrCodeBase64: string | null }
  | { fase: "conectado"; organizacao: string }
  | { fase: "invalido"; mensagem: string }
  | { fase: "erro" };

async function consulta(token: string): Promise<Situacao> {
  try {
    const resposta = await fetch(`/api/publico/whatsapp/${encodeURIComponent(token)}`, { cache: "no-store" });
    const corpo = await resposta.json().catch(() => null);
    if (resposta.status === 404) return { fase: "invalido", mensagem: corpo?.message ?? "Este link é inválido ou já venceu." };
    if (!resposta.ok || !corpo) return { fase: "erro" };
    if (corpo.status === "CONNECTED") return { fase: "conectado", organizacao: corpo.organizacao };
    return { fase: "qr", organizacao: corpo.organizacao, qrCodeBase64: corpo.qrCodeBase64 };
  } catch {
    return { fase: "erro" };
  }
}

export function ConexaoPeloLink({ token }: { token: string }) {
  const [situacao, setSituacao] = useState<Situacao>({ fase: "carregando" });
  const terminou = situacao.fase === "conectado" || situacao.fase === "invalido";
  // Quem abre o link no próprio celular não consegue ler o QR da própria tela:
  // o WhatsApp aceita, no lugar, um código de 8 letras pedido pelo número.
  const [modo, setModo] = useState<"qr" | "numero">("qr");
  const [telefone, setTelefone] = useState("");
  const [codigo, setCodigo] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const [erroDoCodigo, setErroDoCodigo] = useState<string | null>(null);

  async function pedeCodigo() {
    setPedindo(true);
    setErroDoCodigo(null);
    try {
      const resposta = await fetch(`/api/publico/whatsapp/${encodeURIComponent(token)}/codigo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone }),
      });
      const corpo = await resposta.json().catch(() => null);
      if (resposta.ok && corpo?.codigo) setCodigo(String(corpo.codigo));
      else if (resposta.status === 429) setErroDoCodigo("Muitas tentativas. Espere um minuto e tente de novo.");
      else setErroDoCodigo(corpo?.message ?? "Não deu para gerar o código. Tente de novo.");
    } catch {
      setErroDoCodigo("Sem conexão. Confira a internet e tente de novo.");
    } finally {
      setPedindo(false);
    }
  }

  useEffect(() => {
    if (terminou) return;
    let ativo = true;
    const atualiza = () => consulta(token).then((nova) => ativo && setSituacao(nova));
    void atualiza();
    const timer = setInterval(atualiza, CONSULTA_A_CADA_MS);
    return () => {
      ativo = false;
      clearInterval(timer);
    };
  }, [token, terminou]);

  if (situacao.fase === "conectado") {
    return (
      <MolduraDeAutenticacao rodape={null} titulo="WhatsApp conectado ✓" descricao={`O WhatsApp de ${situacao.organizacao} já está ligado à plataforma. Pode fechar esta página.`}>
        <span />
      </MolduraDeAutenticacao>
    );
  }

  if (situacao.fase === "invalido") {
    return (
      <MolduraDeAutenticacao rodape={null} titulo="Link indisponível" descricao={situacao.mensagem}>
        <span />
      </MolduraDeAutenticacao>
    );
  }

  const organizacao = situacao.fase === "qr" ? situacao.organizacao : null;

  if (modo === "numero") {
    return (
      <MolduraDeAutenticacao rodape={null}
        titulo="Conectar pelo número"
        descricao={organizacao ? `Para quem está no celular do WhatsApp de ${organizacao}.` : "Para quem está no próprio celular."}
      >
        <div className="mt-8 flex flex-col gap-4">
          {codigo ? (
            <>
              <p className="text-center font-mono text-[2rem] font-semibold tracking-[0.3em] text-ink" aria-live="polite">
                {codigo.slice(0, 4)}-{codigo.slice(4)}
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-corpo text-ink-soft">
                <li>Abra o WhatsApp deste número.</li>
                <li>Toque em Configurações → Dispositivos conectados → Conectar dispositivo.</li>
                <li>Toque em “Conectar com número de telefone” e digite o código acima.</li>
              </ol>
              <p className="text-corpo text-ink-mute">Esta página avisa sozinha quando conectar. O código vale por poucos minutos.</p>
              <Button variant="secondary" onClick={() => setCodigo(null)}>Gerar outro código</Button>
            </>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void pedeCodigo();
              }}
            >
              <label className="text-corpo text-ink-soft" htmlFor="telefone">Número do WhatsApp com DDD</label>
              <Input
                id="telefone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(85) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
              {erroDoCodigo && <p className="text-corpo text-danger" role="alert">{erroDoCodigo}</p>}
              <Button type="submit" loading={pedindo} disabled={telefone.replace(/\D/g, "").length < 10}>Gerar código</Button>
            </form>
          )}
          <Button variant="ghost" onClick={() => setModo("qr")}>Voltar para o QR Code</Button>
        </div>
      </MolduraDeAutenticacao>
    );
  }

  return (
    <MolduraDeAutenticacao rodape={null}
      titulo="Conectar WhatsApp"
      descricao={organizacao ? `Leia o QR Code com o WhatsApp de ${organizacao}.` : "Preparando o QR Code..."}
    >
      <div className="mt-8 flex flex-col items-center gap-4">
        <Button variant="accent" className="w-full" onClick={() => setModo("numero")}>
          Está no celular? Conectar pelo número
        </Button>
        {situacao.fase === "qr" && situacao.qrCodeBase64 ? (
          <img src={situacao.qrCodeBase64} alt="QR Code para conectar o WhatsApp" className="h-64 w-64 rounded-lg bg-white p-2" />
        ) : (
          <div className="flex h-64 w-64 items-center justify-center rounded-lg border border-line text-corpo text-ink-mute" aria-live="polite">
            {situacao.fase === "erro" ? "Sem conexão. Tentando de novo..." : "Gerando o QR Code..."}
          </div>
        )}
        <ol className="list-decimal space-y-1 pl-5 text-corpo text-ink-soft">
          <li>No celular, abra o WhatsApp.</li>
          <li>Toque em Configurações → Dispositivos conectados → Conectar dispositivo.</li>
          <li>Aponte a câmera para este QR Code.</li>
        </ol>
      </div>
    </MolduraDeAutenticacao>
  );
}
