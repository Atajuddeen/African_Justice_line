import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext } from '@justiceline/contracts';
import { CurrentUser, Public } from '../../common/guards/auth.guard';
import { ChildProtectionService } from './child-protection.service';

@ApiTags('Child Protection & Safe Referral System')
@Controller('child-protection')
export class ChildProtectionController {
  constructor(private readonly cpService: ChildProtectionService) {}

  @Public()
  @Get('resources')
  publicResources() {
    return this.cpService.getPublicResources();
  }

  @ApiBearerAuth()
  @Post('cases')
  createReport(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.cpService.createSafeReport(user, body);
  }

  @ApiBearerAuth()
  @Get('cases')
  listCases(@CurrentUser() user: AuthUserContext) {
    return this.cpService.listCases(user);
  }

  @ApiBearerAuth()
  @Get('cases/:id')
  getCase(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Req() req: { ip?: string },
  ) {
    return this.cpService.getCaseById(user, id, req.ip);
  }

  @ApiBearerAuth()
  @Post('cases/:id/refer')
  refer(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { referralOrganisationId: string; notes?: string },
  ) {
    return this.cpService.referToOrganisation(user, id, body);
  }

  @ApiBearerAuth()
  @Patch('cases/:id/follow-up')
  followUp(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { followUpStatus?: string; resolutionStatus?: string; notes?: string },
  ) {
    return this.cpService.updateFollowUp(user, id, body);
  }
}
