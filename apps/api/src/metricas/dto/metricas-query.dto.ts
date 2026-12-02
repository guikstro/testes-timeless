import { AdPlatform } from "@prisma/client";
import { IsEnum, IsOptional } from "class-validator";
import { DiaCivil } from "../../common/validation/dia-civil";

export class MetricasQueryDto {
  @DiaCivil()
  de!: string;

  @DiaCivil()
  ate!: string;

  /** Só esta plataforma no investimento e nos custos. Sem ela, todas. */
  @IsOptional()
  @IsEnum(AdPlatform)
  plataforma?: AdPlatform;
}
