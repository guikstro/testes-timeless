import type { ConexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";

/**
 * Mesma regra da ficha do lead: responder exige uma conexão por QR Code ativa.
 * Explicar o porquê na própria caixa evita a pessoa escrever uma resposta e só
 * então descobrir que ela não pode sair.
 */
export function motivoParaNaoResponder(conexao: ConexaoDoWhatsApp | null | undefined): string | null {
  // Sem saber o estado, não se inventa motivo: a própria tentativa de envio
  // diz se deu certo.
  if (conexao === undefined) return null;
  if (!conexao || conexao.status === "DISCONNECTED") {
    return "Conecte um número de WhatsApp para responder por aqui.";
  }
  if (conexao.status === "PENDING_QR") {
    return "Leia o QR Code na tela de integrações para ativar a conexão.";
  }
  if (conexao.provider !== "EVOLUTION") {
    return "Responder pela plataforma está disponível apenas na conexão por QR Code.";
  }
  return null;
}

