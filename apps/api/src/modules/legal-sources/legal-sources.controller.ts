import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, PermissionCode } from '@justiceline/contracts';
import { CurrentUser, Public, RequirePermissions } from '../../common/guards/auth.guard';
import { LegalSourcesService } from './legal-sources.service';

@ApiTags('Legal Sources & Court Decisions')
@Controller('legal-sources')
export class LegalSourcesController {
  constructor(private readonly legalSources: LegalSourcesService) {}

  @Public()
  @Get('search')
  search(
    @Query('q') q?: string,
    @Query('countryId') countryId?: string,
    @Query('instrumentType') instrumentType?: string,
    @Query('status') status?: string,
    @Query('includeAll') includeAll?: string,
  ) {
    return this.legalSources.searchSources({
      q,
      countryId,
      instrumentType,
      status,
      includeUnverifiedTest: includeAll === 'true',
    });
  }

  @Public()
  @Get('institutions')
  listInstitutions(@Query('countryId') countryId?: string) {
    return this.legalSources.listInstitutions(countryId);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LEGAL_SOURCE_SUBMIT)
  @Post()
  submit(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.legalSources.submitSource(user, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LEGAL_SOURCE_REVIEW)
  @Post(':id/reviews')
  review(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Body() body: any) {
    return this.legalSources.recordReview(user, id, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LEGAL_SOURCE_SUBMIT)
  @Post(':id/versions')
  addVersion(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Body() body: any) {
    return this.legalSources.addVersion(user, id, body);
  }

  @Public()
  @Get('court-cases')
  searchCourtCases(@Query('q') q?: string, @Query('countryId') countryId?: string) {
    return this.legalSources.searchCourtCases(q, countryId);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LEGAL_SOURCE_SUBMIT)
  @Post('court-cases')
  createCourtCase(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.legalSources.createCourtCase(user, body);
  }
}
