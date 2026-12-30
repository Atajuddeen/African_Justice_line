import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { loadAppConfig } from '@justiceline/config';
import { PrismaService } from './common/prisma.service';
import { AuditService } from './common/audit.service';
import { TerritoryAccessService } from './common/territory.service';
import { JwtRbacGuard } from './common/guards/auth.guard';
import { HealthController } from './modules/health/health.controller';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { TerritoryController } from './modules/territory/territory.controller';
import { TerritoryService } from './modules/territory/territory.service';
import { LegalSourcesController } from './modules/legal-sources/legal-sources.controller';
import { LegalSourcesService } from './modules/legal-sources/legal-sources.service';
import { AiController } from './modules/ai/ai.controller';
import { AiOrchestrationService } from './modules/ai/ai.service';
import { CasesController } from './modules/cases/cases.controller';
import { CasesService } from './modules/cases/cases.service';
import { LawyersController } from './modules/lawyers/lawyers.controller';
import { LawyersService } from './modules/lawyers/lawyers.service';
import { VoiceController } from './modules/voice/voice.controller';
import { VoiceService } from './modules/voice/voice.service';
import { DashboardsController } from './modules/dashboards/dashboards.controller';
import { DashboardsService } from './modules/dashboards/dashboards.service';
import { SettingsController } from './modules/settings/settings.controller';
import { SettingsService } from './modules/settings/settings.service';
import { ChildProtectionController } from './modules/child-protection/child-protection.controller';
import { ChildProtectionService } from './modules/child-protection/child-protection.service';
import { OrganisationsController } from './modules/organisations/organisations.controller';
import { OrganisationsService } from './modules/organisations/organisations.service';
import { ImpactController } from './modules/impact/impact.controller';
import { ImpactService } from './modules/impact/impact.service';
import { UssdController } from './modules/ussd/ussd.controller';
import { UssdService } from './modules/ussd/ussd.service';

const cfg = loadAppConfig();

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    JwtModule.register({
      global: true,
      secret: cfg.jwtSecret,
      signOptions: { expiresIn: cfg.jwtExpiresIn as any },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    TerritoryController,
    LegalSourcesController,
    AiController,
    CasesController,
    LawyersController,
    VoiceController,
    DashboardsController,
    SettingsController,
    ChildProtectionController,
    OrganisationsController,
    ImpactController,
    UssdController,
  ],
  providers: [
    PrismaService,
    AuditService,
    TerritoryAccessService,
    AuthService,
    TerritoryService,
    LegalSourcesService,
    AiOrchestrationService,
    CasesService,
    LawyersService,
    VoiceService,
    DashboardsService,
    SettingsService,
    ChildProtectionService,
    OrganisationsService,
    ImpactService,
    UssdService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtRbacGuard },
  ],
})
export class AppModule {}
