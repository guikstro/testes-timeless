import { aparelhoDe, aplicativoDe, classificaCliques, ehRobo } from "./classifica-clique";

const IPHONE_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,3; iOS 18_1; pt_BR; pt; scale=3.00; 1290x2796; 654321)";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

describe("classifica-clique", () => {
  it("separa prévias de link e robôs de gente", () => {
    expect(ehRobo("WhatsApp/2.24.25.78 A")).toBe(true);
    expect(ehRobo("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")).toBe(true);
    expect(ehRobo("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(ehRobo("curl/8.7.1")).toBe(true);
    expect(ehRobo(null)).toBe(true);
    expect(ehRobo(IPHONE_INSTAGRAM)).toBe(false);
    expect(ehRobo(ANDROID_CHROME)).toBe(false);
  });

  it("diz o aparelho e o aplicativo", () => {
    expect(aparelhoDe(IPHONE_INSTAGRAM)).toBe("Celular");
    expect(aparelhoDe(ANDROID_CHROME)).toBe("Celular");
    expect(aparelhoDe(MAC_SAFARI)).toBe("Computador");
    expect(aplicativoDe(IPHONE_INSTAGRAM)).toBe("Instagram");
    expect(aplicativoDe(ANDROID_CHROME)).toBe("Chrome");
    expect(aplicativoDe(MAC_SAFARI)).toBe("Safari");
  });

  it("conta como repetido o mesmo navegador no mesmo link em menos de 30 minutos", () => {
    const t = (min: number) => new Date(Date.UTC(2026, 11, 2, 12, min));
    const tipos = classificaCliques([
      { trackingLinkId: "a", clickedAt: t(0), userAgent: ANDROID_CHROME },
      { trackingLinkId: "a", clickedAt: t(5), userAgent: ANDROID_CHROME },
      { trackingLinkId: "b", clickedAt: t(6), userAgent: ANDROID_CHROME },
      { trackingLinkId: "a", clickedAt: t(7), userAgent: "WhatsApp/2.24 A" },
      { trackingLinkId: "a", clickedAt: t(45), userAgent: ANDROID_CHROME },
    ]).map((c) => c.tipo);
    expect(tipos).toEqual(["real", "repetido", "real", "robo", "real"]);
  });

  it("clique que virou conversa conta como gente mesmo sem navegador", () => {
    const tipos = classificaCliques(
      [{ trackingLinkId: "a", clickedAt: new Date(), userAgent: null, lead: true }],
      (c) => c.lead,
    ).map((c) => c.tipo);
    expect(tipos).toEqual(["real"]);
  });
});
