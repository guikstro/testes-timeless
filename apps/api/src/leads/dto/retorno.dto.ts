import { IsIn } from "class-validator";
import { PRAZOS_DE_RETORNO, PrazoDeRetorno } from "../retorno";

export class RetornoDto {
  /** Daqui a quanto retomar o contato, ou "limpar" para tirar o lembrete. */
  @IsIn([...PRAZOS_DE_RETORNO, "limpar"])
  prazo!: PrazoDeRetorno | "limpar";
}
