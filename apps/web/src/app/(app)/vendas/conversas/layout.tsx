import { ExigeArea } from "@/components/exige-area";
import { VocabularioProvider } from "@/components/vocabulario-contexto";
import { vocabularioAtual } from "@/lib/vocabulario-atual";

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ExigeArea caminho="/vendas/conversas">
      <VocabularioProvider valor={await vocabularioAtual()}>{children}</VocabularioProvider>
    </ExigeArea>
  );
}
