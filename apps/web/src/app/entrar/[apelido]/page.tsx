import { Suspense } from "react";
import { redirect } from "next/navigation";
import { marcaPeloApelido } from "@/lib/marca-publica";
import { LoginForm } from "../../login/login-form";

export const metadata = { title: "Entrar" };

/**
 * `/entrar/<apelido do cliente>`: a entrada com a logo, a cor e o estilo do
 * cliente, num endereço curto que dá para ditar ou imprimir. O `/login?marca=`
 * continua valendo para os links já enviados.
 */
export default async function EntrarComMarcaPage({ params }: { params: Promise<{ apelido: string }> }) {
  const { apelido } = await params;
  const marca = await marcaPeloApelido(apelido);
  // Apelido que não existe cai na entrada comum, sem página de erro no caminho de quem só quer entrar.
  if (!marca) redirect("/login");
  return (
    <Suspense>
      <LoginForm marca={marca} />
    </Suspense>
  );
}
