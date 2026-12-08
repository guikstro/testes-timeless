import { apiFetch } from "@/lib/api-client";
import { Card, CardHeader } from "@/components/ui/card";
import { estiloValido } from "@/lib/estilos";
import { EscolhaDeEstilo } from "./escolha-de-estilo";
import { LinkDeEntrada } from "./link-de-entrada";
import { BrandForm } from "./brand-form";
import { LogoUpload } from "./logo-upload";

interface Organization {
  id: string;
  name: string;
  slug?: string | null;
  logoUrl: string | null;
  brandColor: string | null;
  estilo?: string | null;
}

/**
 * Aparência sai da primeira aba de propósito.
 *
 * Logo e cor se definem uma vez e quase não se voltam a tocar, enquanto os
 * gatilhos e a equipe mudam toda semana. Abrir as configurações no que se usa
 * mais poupa um clique por visita a quem trabalha aqui todo dia.
 */
export async function AbaAparencia() {
  const organization = await apiFetch<Organization>("/organizations/current");

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <CardHeader
          title="Estilo"
          description="O jeito do painel para toda a equipe: cores de fundo, texto e a fonte dos títulos. A cor da marca vale em qualquer um."
          className="mb-5"
        />
        <EscolhaDeEstilo atual={estiloValido(organization.estilo)} />
      </Card>

      <Card className="p-6">
        <CardHeader
          title="Logo"
          description="Aparece no menu, no cabeçalho do relatório e onde mais a marca precisar."
          className="mb-5"
        />
        {/*
          Enviar arquivo vem primeiro. O campo de URL continua logo abaixo,
          para quem já hospeda a imagem em algum lugar, mas antes ele era a
          única forma: quem não tinha onde hospedar ficava sem logo.
        */}
        <LogoUpload organizationName={organization.name} logoUrl={organization.logoUrl} />
      </Card>

      <Card className="p-6">
        <CardHeader
          title="Cor da marca"
          description="Pinta o menu, os botões, os gráficos e os destaques da plataforma inteira."
          className="mb-6"
        />
        <BrandForm
          organizationName={organization.name}
          logoUrl={organization.logoUrl}
          brandColor={organization.brandColor}
        />
      </Card>
      <Card className="p-6">
        <CardHeader
          title="Entrada com a sua marca"
          description="Quem entrar por este link vê a sua logo, a sua cor e o seu estilo na tela de entrada. Os convites já abrem assim."
          className="mb-4"
        />
        <LinkDeEntrada organizationId={organization.id} apelido={organization.slug} />
      </Card>
    </div>
  );
}
