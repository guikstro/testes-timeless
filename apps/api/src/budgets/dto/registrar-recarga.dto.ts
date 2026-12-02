import { Type } from "class-transformer";
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export class RegistrarRecargaDto {
  @IsIn(["GOOGLE", "META"])
  plataforma!: "GOOGLE" | "META";

  /** Em centavos. */
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(100_000_000)
  valorCentavos!: number;

  /** Dia em que o dinheiro entrou, AAAA-MM-DD. */
  @IsDateString()
  pagoEm!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  observacao?: string;
}
