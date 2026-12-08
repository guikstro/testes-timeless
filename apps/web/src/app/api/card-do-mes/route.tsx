import { ImageResponse } from "next/og";
import { apiFetch } from "@/lib/api-client";
import { linhasDoCard, mesDoCard } from "@/lib/card-do-mes";
import { hojeEmBrasilia } from "@/lib/medicao-de-leads";
import type { Metricas } from "@/lib/metricas";
import { sessaoAtual } from "@/lib/sessao";

/** Retrato 4:5, o tamanho do feed do Instagram. */
const LARGURA = 1080;
const ALTURA = 1350;

/** A logo vira dado dentro da imagem; sem ela (ou se não carregar), entram as iniciais. */
async function logoComoDado(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const resposta = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const tipo = resposta.headers.get("content-type") ?? "";
    if (!resposta.ok || !/^image\/(png|jpe?g|webp|gif)/.test(tipo)) return null;
    const bytes = Buffer.from(await resposta.arrayBuffer());
    if (bytes.length > 2_000_000) return null;
    return `data:${tipo};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/**
 * O card do mês: os resultados do cliente numa imagem para baixar e postar.
 * Só dados da própria empresa de quem pede, lidos com a sessão dele.
 */
export async function GET(request: Request) {
  const pedido = new URL(request.url).searchParams.get("mes");
  const mes = mesDoCard(pedido, hojeEmBrasilia());

  let sessao;
  let metricas: Metricas;
  try {
    sessao = await sessaoAtual();
    const visao = await apiFetch<{ metricas: Metricas }>(
      `/analytics/overview?de=${mes.de}&ate=${mes.ate}`,
    );
    metricas = visao.metricas;
  } catch {
    return new Response("Sem acesso aos números deste mês.", { status: 403 });
  }

  const { organization } = sessao;
  const cor = /^#[0-9a-f]{6}$/i.test(organization.brandColor ?? "")
    ? organization.brandColor!
    : "#007D5E";
  const logo = await logoComoDado(organization.logoUrl);
  const linhas = linhasDoCard({
    conversas: metricas.conversas,
    clientes: metricas.clientes,
    receitaCentavos: metricas.receitaConfirmadaCentavos,
  });

  const imagem = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "96px 88px",
        backgroundColor: "#0B0B0B",
        backgroundImage: `radial-gradient(circle at 100% 0%, ${cor}55 0%, #0B0B0B00 45%), radial-gradient(circle at 0% 100%, ${cor}33 0%, #0B0B0B00 40%)`,
        color: "#F5F5F4",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            width={88}
            height={88}
            style={{
              borderRadius: 22,
              objectFit: "contain",
              backgroundColor: "#FFFFFF",
            }}
            alt=""
          />
        ) : (
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: 22,
              backgroundColor: cor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 36,
              fontWeight: 700,
              color: "#FFFFFF",
            }}
          >
            {iniciais(organization.name)}
          </div>
        )}
        <div style={{ display: "flex", fontSize: 40, fontWeight: 600 }}>
          {organization.name}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 26,
            letterSpacing: 5,
            color: "#A8A29E",
            textTransform: "uppercase",
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: cor,
            }}
          />
          {`Resultados de ${mes.rotulo}`}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 48,
            gap: 28,
          }}
        >
          {linhas.map((l) => (
            <div
              key={l.texto}
              style={{ display: "flex", alignItems: "baseline", gap: 28 }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 150,
                  fontWeight: 700,
                  letterSpacing: -6,
                  lineHeight: 1,
                }}
              >
                {l.numero}
              </div>
              <div style={{ display: "flex", fontSize: 52, color: "#D6D3D1" }}>
                {l.texto}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 26,
          color: "#A8A29E",
        }}
      >
        <div style={{ display: "flex" }}>
          Do anúncio à venda, medido contato por contato
        </div>
        <div style={{ display: "flex", fontWeight: 600, color: "#F5F5F4" }}>
          Timeless
        </div>
      </div>
    </div>,
    { width: LARGURA, height: ALTURA },
  );

  // Os Óculos da Sky saem com o primeiro card baixado (Fase 7B). Falhar aqui não impede o download.
  await apiFetch("/sky/registro", {
    method: "POST",
    body: JSON.stringify({ evento: "card-do-mes" }),
  }).catch(() => null);

  const nomeDoArquivo = `resultados-${mes.chave}.png`;
  imagem.headers.set("Cache-Control", "private, no-store");
  imagem.headers.set(
    "Content-Disposition",
    `inline; filename="${nomeDoArquivo}"`,
  );
  return imagem;
}
