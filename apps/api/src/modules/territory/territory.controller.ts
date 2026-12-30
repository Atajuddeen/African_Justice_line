import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, PermissionCode, RoleCode } from '@justiceline/contracts';
import { CurrentUser, Public, RequirePermissions } from '../../common/guards/auth.guard';
import { TerritoryService } from './territory.service';

@ApiTags('Territory & Administrative Hierarchy')
@Controller('territory')
export class TerritoryController {
  constructor(private readonly territoryService: TerritoryService) {}

  @Public()
  @Get('countries')
  listCountries(@Query('all') all?: string) {
    return this.territoryService.listCountries(all === 'true');
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.COUNTRY_MANAGE)
  @Post('countries')
  createCountry(
    @CurrentUser() user: AuthUserContext,
    @Body()
    body: {
      isoCode: string;
      name: string;
      officialName?: string;
      defaultLanguage?: string;
      supportedLanguages?: string[];
      currencyCode?: string;
      phonePrefix?: string;
      status?: string;
      levelTypes?: Array<{ levelRank: number; name: string; pluralName?: string }>;
    },
  ) {
    return this.territoryService.createCountry(user, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.COUNTRY_MANAGE)
  @Patch('countries/:id/status')
  updateCountryStatus(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.territoryService.updateCountryStatus(user, id, body.status);
  }

  @Public()
  @Get('countries/:countryId/divisions')
  listDivisions(
    @Param('countryId') countryId: string,
    @Query('parentId') parentId?: string,
  ) {
    return this.territoryService.listDivisions(countryId, parentId);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.DIVISION_MANAGE)
  @Post('divisions')
  createDivision(
    @CurrentUser() user: AuthUserContext,
    @Body()
    body: {
      countryId: string;
      levelTypeId: string;
      parentDivisionId?: string;
      code?: string;
      displayName: string;
      officialName?: string;
    },
  ) {
    return this.territoryService.createDivision(user, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.DIVISION_MANAGE)
  @Patch('divisions/:id')
  updateDivision(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { displayName?: string; officialName?: string; status?: string },
  ) {
    return this.territoryService.updateDivision(user, id, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.ROLE_ASSIGN_SUBORDINATE)
  @Post('assignments')
  assignRoleAndTerritory(
    @CurrentUser() user: AuthUserContext,
    @Body()
    body: {
      targetUserId: string;
      roleCode: RoleCode;
      countryId: string;
      divisionId?: string | null;
      scopeLevel: 'COUNTRY' | 'STATE' | 'LGA' | 'CITY';
    },
  ) {
    return this.territoryService.assignRoleAndTerritory(user, body);
  }

  @ApiBearerAuth()
  @Get('roles')
  listRoles() {
    return this.territoryService.listRoles();
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.ROLE_ASSIGN_SUBORDINATE)
  @Get('users')
  listUsers(@CurrentUser() user: AuthUserContext) {
    return this.territoryService.listUsersForAdmin(user);
  }

  @Public()
  @Get('countries/:countryId/onboarding')
  getOnboarding(@Param('countryId') countryId: string) {
    return this.territoryService.getCountryOnboarding(countryId);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.COUNTRY_MANAGE)
  @Patch('countries/:countryId/onboarding')
  updateOnboarding(
    @CurrentUser() user: AuthUserContext,
    @Param('countryId') countryId: string,
    @Body() body: any,
  ) {
    return this.territoryService.updateCountryOnboarding(user, countryId, body);
  }
}
