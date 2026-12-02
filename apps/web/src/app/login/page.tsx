import { Suspense } from "react";
import { marcaPublica } from "@/lib/marca-publica";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar" };

/** `/login?marca=<id do cliente>` mostra a logo, a cor e o estilo do cliente. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ marca?: string }> }) {
  const { marca } = await searchParams;
  const daMarca = await marcaPublica(marca);
  return (
    <Suspense>
      <LoginForm marca={daMarca} />
    </Suspense>
  );
}
