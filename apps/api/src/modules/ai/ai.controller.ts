import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, PermissionCode } from '@justiceline/contracts';
import { CurrentUser, Public, RequirePermissions } from '../../common/guards/auth.guard';
import { AiOrchestrationService } from './ai.service';

@ApiTags('AI Legal Assistant & Legal Research')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiOrchestrationService) {}

  @Public()
  @Get('status')
  status() {
    return this.aiService.getProviderStatus();
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.AI_ASSIST_USE)
  @Post('assist')
  assist(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.aiService.legalAssist(user, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.AI_ASSIST_USE)
  @Post('rights-powers')
  rightsPowers(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.aiService.analyzeInstitutionalPower(user, body);
  }

  @ApiBearerAuth()
  @Post('translate')
  translate(@Body() body: any) {
    return this.aiService.translateText(body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LEGAL_RESEARCH_USE)
  @Post('research-sessions')
  saveResearch(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.aiService.saveResearchSession(user, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LEGAL_RESEARCH_USE)
  @Get('research-sessions')
  listResearch(@CurrentUser() user: AuthUserContext) {
    return this.aiService.listResearchSessions(user);
  }
}
