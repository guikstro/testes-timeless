"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { destinoSeguro } from "@/lib/destino-seguro";
import { useRouter, useSearchParams } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { esquecerUltimoNome, gravarUltimoNome, lerUltimoNome } from "@/lib/last-user";
import { CabecalhoDaMarca } from "@/components/cabecalho-da-marca";
import type { MarcaPublica } from "@/lib/marca-publica";

const FALLBACK = "Não foi possível entrar.";

/**
 * Lê a mensagem de erro sem confiar que a resposta tem corpo. Um
 * `response.json()` direto quebra a tela com "Unexpected end of JSON input"
 * quando a API responde vazio — e um erro de rede não pode virar tela branca.
 */
async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return typeof body?.message === "string" ? body.message : FALLBACK;
  } catch {
    return response.status >= 500 ? "O servidor não respondeu. Tente de novo." : FALLBACK;
  }
}

export function LoginForm({ marca = null }: { marca?: MarcaPublica | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nome, setNome] = useState<string | null>(null);
  /*
    Segunda etapa da entrada.

    Um estado, e não outra tela: a pessoa está no meio de entrar, e mandá-la
    para outra rota faria o botão de voltar do navegador quebrar o fluxo. O
    desafio em si nunca chega aqui, ele vive num cookie httpOnly gravado pelo
    servidor.
  */
  const [pedindoCodigo, setPedindoCodigo] = useState(false);
  const [codigo, setCodigo] = useState("");

  // Depois da montagem, nunca durante a renderização no servidor: o servidor
  // não tem acesso ao armazenamento do navegador, e ler ali quebraria a
  // hidratação com um texto diferente do que ele mandou.
  useEffect(() => setNome(lerUltimoNome()), []);

  // Quem acabou de redefinir a senha chega aqui vindo do link do e-mail, e
  // sem uma confirmação a tela de entrada parece que a troca não aconteceu.
  const senhaRedefinida = searchParams.get("senhaRedefinida") === "1";
  const emailTrocado = searchParams.get("emailTrocado") === "1";

  /*
    Por que a pessoa voltou para cá sem ter pedido.

    Ser devolvido ao login sem explicação parece defeito. Com a frase certa,
    a sessão encerrada em outro aparelho vira uma confirmação de que o botão
    funcionou, e o código de entrada vencido vira instrução em vez de mistério.
  */
  const MOTIVOS: Record<string, string> = {
    "sessao-encerrada": "Sua sessão foi encerrada. Entre de novo para continuar.",
    "entrada-expirada": "Este acesso ao cliente expirou ou já foi usado. Volte à administração e entre de novo.",
    "saiu-do-cliente": "Visita ao cliente encerrada. A administração continua aberta na outra aba.",
  };
  const motivo = MOTIVOS[searchParams.get("motivo") ?? ""];

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        setError(await readErrorMessage(response));
        return;
      }

      const body = await response.json().catch(() => null);

      // Senha certa e sessão nenhuma: falta o segundo fator.
      if (body?.mfaObrigatorio) {
        setPedindoCodigo(true);
        return;
      }

      // Só grava depois de a entrada dar certo, então o nome guardado é
      // sempre de quem provou ser quem diz ser neste navegador.
      gravarUltimoNome(body?.firstName ?? null);

      router.push(destinoSeguro(searchParams.get("next")));
      router.refresh();
    } catch {
      setError("Sem conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmarCodigo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    /*
      O valor vem do campo, não do estado. O envio automático no sexto dígito
      dispara no mesmo onChange que chama setCodigo, antes de o React
      atualizar o estado: lendo `codigo` aqui, ia para a API o valor com
      cinco dígitos (ou vazio, quando o código era colado).
    */
    const valor = String(new FormData(event.currentTarget).get("codigo") ?? codigo).trim();

    try {
      const response = await fetch("/api/auth/mfa/completar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: valor }),
      });

      if (!response.ok) {
        // A cópia sai antes da leitura: clonar depois de ler o corpo lança
        // erro, e o catch abaixo mostrava "Sem conexão" no lugar da mensagem.
        const copia = response.clone();
        setError(await readErrorMessage(response));
        // Desafio vencido devolve à senha: insistir no código com o cookie
        // morto deixaria a pessoa tentando algo que não pode dar certo.
        if (response.status === 401) {
          const body = await copia.json().catch(() => null);
          if (body?.code === "DESAFIO_EXPIRADO") {
            setPedindoCodigo(false);
            setCodigo("");
          }
        }
        return;
      }

      const body = await response.json().catch(() => null);
      gravarUltimoNome(body?.firstName ?? null);
      router.push(destinoSeguro(searchParams.get("next")));
      router.refresh();
    } catch {
      setError("Sem conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  /**
   * Campo com traço embaixo, não caixa fechada.
   *
   * O lockup da marca é tipografia sobre vazio; caixas com borda em volta de
   * tudo brigariam com isso. O traço marca a linha de escrita e some quando
   * não é necessário — é o mesmo princípio de deixar o conteúdo falar.
   */
  const field =
    "peer h-12 w-full border-0 border-b border-line bg-transparent px-0 text-destaque text-ink " +
    "transition-colors duration-200 placeholder:text-ink-mute/60 " +
    "focus:border-accent focus:outline-none focus:ring-0";

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas px-6 py-8">
      {/*
        Um único brilho, na cor da marca, atrás do conteúdo. Um só, e discreto:
        a identidade da Timeless é tipografia sobre vazio, e três manchas
        coloridas seriam ruído competindo com ela.
      */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute left-1/2 top-[-30vh] h-[70vh] w-[110vw] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(var(--accent)/0.16),transparent)] blur-[80px] motion-safe:animate-drift" />
      </div>

      <header className="relative z-10 flex items-center justify-between">
        {/*
          Sem logotipo enquanto o produto não tem nome. A tagline sustenta a
          identidade sozinha: um marcador de posição com nome falso envelhece
          pior que a ausência dele.
        */}
        <CabecalhoDaMarca marca={marca} />
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center py-10">
        <div className="animate-rise-in w-full max-w-[30rem]">
          {/*
            Caixa alta e pesada, como os títulos do material da marca. É o
            gesto tipográfico da marca. Sem ele a tela seria genérica,
            por mais bem espaçada que estivesse.
          */}
          <h1 className="font-display text-[clamp(2.6rem,7vw,3.9rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.03em] text-ink">
            {/* "De volta" só para quem já entrou neste navegador; para quem chega pela primeira vez, só "Entrar". */}
            {nome ? (
              <>
                Bem-vindo
                <br />
                de volta,
                <br />
                <span className="text-accent">{nome}</span>
              </>
            ) : (
              "Entrar"
            )}
          </h1>

          {nome ? (
            /*
              Saída obrigatória, não cortesia: em computador compartilhado o
              nome de quem entrou por último fica visível para o próximo, e
              precisa haver como apagá-lo sem depender de limpar o navegador.
            */
            <button
              type="button"
              onClick={() => {
                esquecerUltimoNome();
                setNome(null);
              }}
              className="focus-ring mt-4 rounded text-corpo text-ink-mute underline decoration-line underline-offset-4 transition-colors hover:text-ink"
            >
              Não é você? Entrar com outra conta
            </button>
          ) : (
            <p className="mt-5 max-w-sm text-destaque leading-relaxed text-ink-soft">
              {marca
                ? `Os resultados de ${marca.nome}, do anúncio à venda.`
                : "Cada contato, do anúncio à venda, com a origem provada, nunca deduzida."}
            </p>
          )}

          {motivo ? (
            <p role="status" className="animate-rise-in mt-6 border-l-2 border-accent pl-3 text-corpo text-ink-soft">
              {motivo}
            </p>
          ) : null}

          {senhaRedefinida ? (
            <p role="status" className="animate-rise-in mt-6 border-l-2 border-accent pl-3 text-corpo text-ink-soft">
              Senha alterada. Entre com a nova.
            </p>
          ) : null}

          {emailTrocado ? (
            <p role="status" className="animate-rise-in mt-6 border-l-2 border-accent pl-3 text-corpo text-ink-soft">
              E-mail confirmado. Entre com o endereço novo.
            </p>
          ) : null}

          {pedindoCodigo ? (
            /*
              Segunda etapa: só o código.

              O e-mail e a senha saem da tela porque já foram aceitos, e
              deixá-los visíveis convidaria a corrigi-los, o que não é mais
              possível sem recomeçar.
            */
            <form onSubmit={confirmarCodigo} className="animate-rise-in mt-10 flex flex-col gap-7">
              <div>
                <label htmlFor="login-codigo" className="mb-1.5 block text-apoio font-medium text-ink-mute">
                  Código de verificação
                </label>
                <input
                  id="login-codigo"
                  name="codigo"
                  // `one-time-code` é o que faz o iPhone e o Android
                  // oferecerem o código do autenticador no teclado.
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  autoFocus
                  required
                  placeholder="000000"
                  value={codigo}
                  onChange={(event) => {
                    const valor = event.target.value;
                    setCodigo(valor);
                    // Seis dígitos é o código do aplicativo completo: entra sem
                    // precisar do botão. Código de recuperação (mais longo) segue no clique.
                    if (/^\d{6}$/.test(valor.trim()) && !loading) event.currentTarget.form?.requestSubmit();
                  }}
                  className={`${field} font-mono tracking-[0.4em]`}
                />
                <p className="mt-2 text-corpo text-ink-mute">
                  Os seis dígitos do seu aplicativo autenticador. Sem o aparelho em mãos, use um dos códigos de
                  recuperação que você guardou.
                </p>
              </div>

              {error ? (
                <p role="alert" className="animate-rise-in border-l-2 border-danger pl-3 text-corpo text-danger">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                aria-busy={loading || undefined}
                className="focus-ring group mt-1 inline-flex h-14 items-center justify-center gap-3 rounded-full bg-accent px-7 text-destaque font-semibold text-accent-contrast transition-all duration-200 ease-soft hover:brightness-110 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60"
              >
                <span>{loading ? "Confirmando" : "Confirmar"}</span>
                {loading ? (
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-30" />
                    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPedindoCodigo(false);
                  setCodigo("");
                  setError(null);
                }}
                className="focus-ring -mt-3 self-start rounded text-corpo text-ink-mute underline decoration-line underline-offset-4 transition-colors hover:text-ink"
              >
                Voltar
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-7">
              <div className="relative">
                <label htmlFor="login-email" className="mb-1.5 block text-apoio font-medium text-ink-mute">
                  E-mail
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="voce@empresa.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={field}
                />
              </div>

              <div className="relative">
                <label htmlFor="login-password" className="mb-1.5 block text-apoio font-medium text-ink-mute">
                  Senha
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={revealed ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={`${field} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setRevealed((current) => !current)}
                    // O rótulo descreve o estado atual, não o que o clique fará —
                    // sem ele o leitor de tela anuncia apenas "botão".
                    aria-label={revealed ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={revealed}
                    className="focus-ring absolute right-0 top-1 flex h-10 w-10 items-center justify-center rounded-full text-ink-mute transition-colors hover:text-ink"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-[18px] w-[18px]"
                      aria-hidden
                    >
                      {revealed ? (
                        <>
                          <path d="M3 3l18 18M10.6 10.6a3 3 0 004.2 4.2" />
                          <path d="M9.4 5.2A9.5 9.5 0 0112 5c5 0 9 4.5 9 7a12 12 0 01-2.4 3.3M6.2 6.7C3.9 8.2 3 10.4 3 12c0 2.5 4 7 9 7a9.7 9.7 0 003.4-.6" />
                        </>
                      ) : (
                        <>
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </svg>
                  </button>
                </div>
              </div>

              {/*
              O caminho de volta fica junto do campo de senha, que é onde a
              pessoa descobre que não lembra dela. Sem este link a recuperação
              existia no servidor e não existia para quem precisa.
            */}
              <Link
                href="/esqueci-senha"
                className="focus-ring -mt-4 self-start rounded text-corpo text-ink-mute underline decoration-line underline-offset-4 transition-colors hover:text-ink"
              >
                Esqueci a senha
              </Link>

              {error ? (
                <p role="alert" className="animate-rise-in border-l-2 border-danger pl-3 text-corpo text-danger">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                aria-busy={loading || undefined}
                className="focus-ring group mt-1 inline-flex h-14 items-center justify-center gap-3 rounded-full bg-accent px-7 text-destaque font-semibold text-accent-contrast transition-all duration-200 ease-soft hover:brightness-110 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60"
              >
                <span>{loading ? "Entrando" : "Entrar"}</span>
                {loading ? (
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-30" />
                    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                ) : null}
              </button>
            </form>
          )}

          {pedindoCodigo ? null : (
            <div className="mt-8 flex flex-col gap-3">
              <p className="text-corpo text-ink-mute">Não tem conta?</p>
              <Link
                href="/register"
                className="focus-ring inline-flex h-14 items-center justify-center rounded-full border border-line px-7 text-destaque font-semibold text-ink transition-colors duration-200 ease-soft hover:border-accent"
              >
                Criar conta
              </Link>
            </div>
          )}
        </div>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-rotulo text-ink-mute">
        <span>Do anúncio à venda, cada cliente com a origem provada.</span>
        <span className="flex gap-4">
          <Link href="/termos" className="underline decoration-line underline-offset-4 hover:text-ink">
            Termos de uso
          </Link>
          <Link href="/privacidade" className="underline decoration-line underline-offset-4 hover:text-ink">
            Privacidade
          </Link>
        </span>
      </footer>
    </div>
  );
}
