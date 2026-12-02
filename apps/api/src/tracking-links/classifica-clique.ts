/**
 * O que dá para saber de um clique só pelo navegador que o fez.
 *
 * Nada aqui precisa de banco novo nem de serviço de fora: o user-agent já é
 * gravado em todo clique, então a classificação vale também para os cliques
 * antigos.
 *
 * O motivo principal é separar o que não é gente. Quando um link é colado no
 * WhatsApp, no Instagram ou no Facebook, o próprio aplicativo abre o endereço
 * para montar a prévia, e isso entrava na conta como clique. São os "cliques
 * falsos" que apareciam em links que ninguém tinha usado.
 */

export type TipoDeClique = "real" | "robo" | "repetido";

/** Prévias de link, buscadores e ferramentas: abrem o endereço sem ser uma pessoa. */
const ROBOS = [
  /bot\b|bot\/|crawler|spider|crawl/i,
  /facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher/i,
  /^WhatsApp\//i, // prévia do WhatsApp; o navegador do WhatsApp não começa assim
  /Slackbot|TelegramBot|Discordbot|Twitterbot|LinkedInBot|Pinterest|SkypeUriPreview/i,
  /Google-InspectionTool|AdsBot-Google|Mediapartners-Google|Google-Read-Aloud|GoogleOther|Google-Safety/i,
  /HeadlessChrome|Lighthouse|PhantomJS|Puppeteer|Playwright/i,
  /^curl\/|^Wget\/|python-requests|python-urllib|^Go-http-client|^axios\/|^node-fetch|^okhttp\//i,
];

export function ehRobo(userAgent: string | null | undefined): boolean {
  if (!userAgent || userAgent.trim().length < 10) return true;
  return ROBOS.some((padrao) => padrao.test(userAgent));
}

export type Aparelho = "Celular" | "Computador" | "Tablet" | "Desconhecido";

export function aparelhoDe(userAgent: string | null | undefined): Aparelho {
  if (!userAgent) return "Desconhecido";
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent)) return "Tablet";
  if (/iPhone|iPod|Android.*Mobile|Mobile Safari|Windows Phone/i.test(userAgent)) return "Celular";
  if (/Windows NT|Macintosh|X11|Linux x86_64|CrOS/i.test(userAgent)) return "Computador";
  return "Desconhecido";
}

/** O sistema do aparelho, com a versão quando ela vem no navegador. */
export function sistemaDe(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  const ios = /(?:iPhone|iPad|CPU) OS (\d+)[_.](\d+)/.exec(userAgent);
  if (ios) return `iOS ${ios[1]}.${ios[2]}`;
  const android = /Android (\d+(?:\.\d+)?)/.exec(userAgent);
  if (android) return `Android ${android[1]}`;
  if (/Windows NT/.test(userAgent)) return "Windows";
  if (/Mac OS X/.test(userAgent)) return "macOS";
  if (/CrOS/.test(userAgent)) return "ChromeOS";
  if (/Linux/.test(userAgent)) return "Linux";
  return null;
}

/** O aplicativo onde a pessoa estava quando clicou: diz mais que a etiqueta do link. */
export function aplicativoDe(userAgent: string | null | undefined): string {
  if (!userAgent) return "Desconhecido";
  if (/Instagram/i.test(userAgent)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(userAgent)) return "Facebook";
  if (/WhatsApp/i.test(userAgent)) return "WhatsApp";
  if (/TikTok|musical_ly|BytedanceWebview/i.test(userAgent)) return "TikTok";
  if (/GSA\/|Google\/\d/i.test(userAgent)) return "App do Google";
  if (/LinkedInApp/i.test(userAgent)) return "LinkedIn";
  if (/Edg\//i.test(userAgent)) return "Edge";
  if (/SamsungBrowser/i.test(userAgent)) return "Samsung Internet";
  if (/CriOS|Chrome\//i.test(userAgent)) return "Chrome";
  if (/Firefox|FxiOS/i.test(userAgent)) return "Firefox";
  if (/Safari\//i.test(userAgent)) return "Safari";
  return "Outro";
}

/** Dois cliques do mesmo aparelho no mesmo link dentro desta janela contam como um. */
export const JANELA_DE_REPETICAO_MS = 30 * 60 * 1000;

export interface CliqueParaClassificar {
  trackingLinkId: string;
  clickedAt: Date;
  userAgent: string | null;
}

/**
 * Classifica uma lista de cliques. A lista precisa vir em ordem de horário.
 *
 * Repetido é a mesma pessoa clicando de novo: mesmo link, mesmo navegador,
 * pouco tempo depois de um clique que já contou. Sem o endereço de IP
 * (que não é guardado) o navegador é o melhor sinal disponível, e no
 * Instagram e no Facebook ele traz até o modelo do aparelho.
 */
export function classificaCliques<T extends CliqueParaClassificar>(
  cliques: T[],
  /** Clique que virou conversa é gente, diga o navegador o que disser. */
  virouConversa: (clique: T) => boolean = () => false,
): (T & { tipo: TipoDeClique })[] {
  const ultimoContado = new Map<string, number>();
  return cliques.map((clique) => {
    if (virouConversa(clique)) {
      ultimoContado.set(`${clique.trackingLinkId}|${clique.userAgent}`, clique.clickedAt.getTime());
      return { ...clique, tipo: "real" as const };
    }
    if (ehRobo(clique.userAgent)) return { ...clique, tipo: "robo" as const };
    const chave = `${clique.trackingLinkId}|${clique.userAgent}`;
    const anterior = ultimoContado.get(chave);
    const agora = clique.clickedAt.getTime();
    if (anterior !== undefined && agora - anterior < JANELA_DE_REPETICAO_MS) {
      return { ...clique, tipo: "repetido" as const };
    }
    ultimoContado.set(chave, agora);
    return { ...clique, tipo: "real" as const };
  });
}
