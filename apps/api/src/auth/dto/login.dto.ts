import { IsEmail, IsOptional, IsString, MaxLength, MinLength, IsUUID } from "class-validator";

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsUUID()
  organizationId?: string;

  /** Token do aparelho que passou pelo segundo fator nas últimas 24 h (cookie httpOnly do site). */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  dispositivoConfiavel?: string;
}
