import { IsString, MaxLength, MinLength } from "class-validator";

/** Número do WhatsApp que vai ser conectado, em qualquer formato: o serviço tira o que não é dígito. */
export class CodigoPeloLinkDto {
  @IsString()
  @MinLength(10)
  @MaxLength(25)
  telefone!: string;
}
