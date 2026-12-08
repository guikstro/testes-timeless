import { Logger } from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service";
import { Registro } from "./pecas";

const logger = new Logger("Sky");

/**
 * Soma um ao contador de algo que só passou a ser registrado na Fase 7
 * (card do mês baixado, retorno marcado, conversa por voz). Fica numa função
 * solta, com o Prisma de quem chama, para o módulo de contatos não depender
 * do módulo da Sky. Nunca derruba quem chamou: a Sky é enfeite, a ação não.
 */
export async function registraNaSky(prisma: PrismaService, organizationId: string, registro: Registro): Promise<void> {
  try {
    await prisma.$executeRaw`
      UPDATE organizations
      SET sky = jsonb_set(
        jsonb_set(COALESCE(sky, '{}'::jsonb), '{registros}', COALESCE(sky->'registros', '{}'::jsonb)),
        ARRAY['registros', ${registro}::text],
        to_jsonb(COALESCE((sky->'registros'->>${registro}::text)::int, 0) + 1)
      )
      WHERE id = ${organizationId}`;
  } catch (erro) {
    logger.warn(JSON.stringify({ event: "sky_registro_falhou", registro, erro: String(erro) }));
  }
}
