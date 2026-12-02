import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { DiaCivil } from "../../common/validation/dia-civil";

export class MensagemDoChatDto {
  @IsIn(["pessoa", "ia"])
  papel!: "pessoa" | "ia";

  @IsString()
  @MaxLength(2000)
  texto!: string;
}

export class PerguntaAoChatDto {
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  pergunta!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => MensagemDoChatDto)
  historico?: MensagemDoChatDto[];
}

export class AnaliseDoRelatorioDto {
  /** O mesmo bloco que a tela mostra em "Dados desta execução". */
  @IsString()
  @MinLength(20)
  @MaxLength(20_000)
  dados!: string;

  @IsOptional()
  @IsBoolean()
  refazer?: boolean;
}

export class LeituraDoInicioDto {
  @DiaCivil()
  de!: string;

  @DiaCivil()
  ate!: string;
}

export class AjustesDaIaDto {
  @IsOptional()
  @IsBoolean()
  ligada?: boolean;

  /** Pedidos por dia para este cliente. Nulo volta ao padrão. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  limiteDiario?: number | null;
}
