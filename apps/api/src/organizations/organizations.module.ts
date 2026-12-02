import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { MfaModule } from "../auth/mfa/mfa.module";
import { OrganizationsController } from "./organizations.controller";
import { OrganizationsService } from "./organizations.service";
import { ArmazenamentoService } from "./upload/armazenamento.service";
import { UploadsController } from "./upload/uploads.controller";
import { ContaController } from "./conta/conta.controller";
import { MarcaPublicaController } from "./marca-publica.controller";
import { ContaService } from "./conta/conta.service";

@Module({
  imports: [AuthModule, MfaModule],
  controllers: [OrganizationsController, UploadsController, ContaController, MarcaPublicaController],
  providers: [OrganizationsService, ArmazenamentoService, ContaService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
