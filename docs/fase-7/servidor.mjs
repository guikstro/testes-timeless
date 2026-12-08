/**
 * Servidor do protótipo da Sky. Serve esta pasta e faz a ponte com o Fish
 * Audio, para a chave nunca ir para o navegador.
 *
 *   node docs/fase-7/servidor.mjs        → http://127.0.0.1:3013/inicio-sky.html
 *
 * A chave vem de FISH_AUDIO_API_KEY (ambiente) ou do .env da raiz do projeto.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const PASTA = fileURLToPath(new URL(".", import.meta.url));
const PORTA = Number(process.env.PORTA ?? 3013);
const FISH = "https://api.fish.audio";
const MODELO = process.env.FISH_AUDIO_MODELO ?? "s1";

function chave() {
  if (process.env.FISH_AUDIO_API_KEY) return process.env.FISH_AUDIO_API_KEY;
  const env = [join(PASTA, "../../.env"), join(PASTA, "../../apps/api/.env")].find((c) => existsSync(c));
  if (!env) return null;
  const linha = readFileSync(env, "utf8").split("\n").find((l) => l.startsWith("FISH_AUDIO_API_KEY="));
  const valor = linha?.slice("FISH_AUDIO_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  return valor || null;
}

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };

function json(res, status, corpo) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(corpo));
}

async function corpo(req) {
  const partes = [];
  for await (const p of req) partes.push(p);
  return Buffer.concat(partes);
}

/** Masculina, feminina ou sem marca, pelas etiquetas e pelo título da voz. */
function genero(modelo) {
  const texto = [...(modelo.tags ?? []), modelo.title ?? "", modelo.description ?? ""].join(" ").toLowerCase();
  if (/\b(female|feminin[ao]|mulher|woman|girl)\b/.test(texto)) return "feminina";
  if (/\b(male|masculin[ao]|homem|man|boy)\b/.test(texto)) return "masculina";
  return null;
}

let vozesEmCache = null;
async function vozes(token) {
  if (vozesEmCache && Date.now() - vozesEmCache.em < 30 * 60_000) return vozesEmCache.lista;
  const r = await fetch(`${FISH}/model?language=pt&page_size=60&page_number=1&sort_by=score`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Fish Audio respondeu ${r.status} ao listar as vozes.`);
  const dados = await r.json();
  const lista = (dados.items ?? [])
    .map((m) => ({ id: m._id, nome: m.title, genero: genero(m), capa: m.cover_image ?? null, curtidas: m.like_count ?? 0 }))
    .filter((v) => v.genero);
  vozesEmCache = { em: Date.now(), lista };
  return lista;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const token = chave();
  try {
    if (url.pathname === "/sky/situacao") return json(res, 200, { voz: Boolean(token) });

    if (url.pathname.startsWith("/sky/") && !token) {
      return json(res, 503, { erro: "Falta a chave do Fish Audio (FISH_AUDIO_API_KEY no .env da raiz do projeto)." });
    }

    if (url.pathname === "/sky/vozes") return json(res, 200, { vozes: await vozes(token) });

    if (url.pathname === "/sky/fala" && req.method === "POST") {
      const { texto, voz } = JSON.parse((await corpo(req)).toString() || "{}");
      if (!texto) return json(res, 400, { erro: "Sem texto." });
      const r = await fetch(`${FISH}/v1/tts`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", model: MODELO },
        body: JSON.stringify({ text: String(texto).slice(0, 600), reference_id: voz || undefined, format: "mp3", latency: "balanced", normalize: true }),
      });
      if (!r.ok) return json(res, 502, { erro: `Fish Audio respondeu ${r.status} ao gerar a fala.` });
      res.writeHead(200, { "content-type": "audio/mpeg", "cache-control": "no-store" });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }

    if (url.pathname === "/sky/ouvir" && req.method === "POST") {
      const audio = await corpo(req);
      if (audio.length < 800) return json(res, 200, { texto: "" });
      const form = new FormData();
      form.append("audio", new Blob([audio], { type: req.headers["content-type"] ?? "audio/webm" }), "fala.webm");
      form.append("language", "pt");
      form.append("ignore_timestamps", "true");
      const r = await fetch(`${FISH}/v1/asr`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form });
      if (!r.ok) return json(res, 502, { erro: `Fish Audio respondeu ${r.status} ao transcrever.` });
      const dados = await r.json();
      return json(res, 200, { texto: (dados.text ?? "").trim() });
    }

    // Arquivos desta pasta.
    const caminho = normalize(join(PASTA, url.pathname === "/" ? "inicio-sky.html" : decodeURIComponent(url.pathname)));
    if (!caminho.startsWith(PASTA) || !existsSync(caminho)) return json(res, 404, { erro: "Não encontrado." });
    res.writeHead(200, { "content-type": TIPOS[extname(caminho)] ?? "application/octet-stream" });
    res.end(await readFile(caminho));
  } catch (erro) {
    json(res, 500, { erro: erro instanceof Error ? erro.message : "Erro no servidor do protótipo." });
  }
}).listen(PORTA, "127.0.0.1", () => {
  console.log(`Protótipo da Sky em http://127.0.0.1:${PORTA}/inicio-sky.html (voz ${chave() ? "ligada" : "sem chave"})`);
});
