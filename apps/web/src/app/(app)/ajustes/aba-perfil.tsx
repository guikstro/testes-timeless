import { Card, CardHeader } from "@/components/ui/card";
import { sessaoAtual } from "@/lib/sessao";
import { FotoDePerfil } from "./foto-de-perfil";
import { NomeDoPerfil } from "./nome-do-perfil";
import { TemaSalvo } from "./tema-salvo";

/** O que é de cada pessoa: nome, foto e tema. Qualquer um da conta mexe no seu. */
export async function AbaPerfil() {
  const sessao = await sessaoAtual();
  return (
    <div className="space-y-5">
      <Card className="p-6">
        <CardHeader title="Seus dados" className="mb-5" />
        <NomeDoPerfil nome={sessao.user.name} email={sessao.user.email} />
      </Card>
      <Card className="p-6">
        <CardHeader title="Foto de perfil" description="Aparece na equipe e ao lado do seu nome." className="mb-5" />
        <FotoDePerfil nome={sessao.user.name} url={sessao.user.avatarUrl ?? null} />
      </Card>
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <CardHeader
            title="Tema"
            description="Claro, escuro ou o mesmo do aparelho. Fica salvo na sua conta e vale em qualquer aparelho."
          />
          <TemaSalvo />
        </div>
      </Card>
    </div>
  );
}
