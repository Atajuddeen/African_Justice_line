import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, PermissionCode } from '@justiceline/contracts';
import { CurrentUser, RequirePermissions } from '../../common/guards/auth.guard';
import { DashboardsService } from './dashboards.service';

@ApiTags('Dashboards, Reports & Audit Logs')
@ApiBearerAuth()
@Controller('dashboards')
export class DashboardsController {
  constructor(private readonly dashboardsService: DashboardsService) {}

  @RequirePermissions(PermissionCode.DASHBOARD_GLOBAL)
  @Get('global')
  global() {
    return this.dashboardsService.getGlobalDashboard();
  }

  @RequirePermissions(PermissionCode.DASHBOARD_COUNTRY)
  @Get('country/:countryId')
  country(@CurrentUser() user: AuthUserContext, @Param('countryId') countryId: string) {
    return this.dashboardsService.getCountryDashboard(user, countryId);
  }

  @Get('territory')
  territory(@CurrentUser() user: AuthUserContext) {
    return this.dashboardsService.getTerritoryDashboard(user);
  }

  @Get('legal-ops')
  legalOps() {
    return this.dashboardsService.getLegalOpsDashboard();
  }

  @Get('audit-logs')
  auditLogs(@CurrentUser() user: AuthUserContext) {
    return this.dashboardsService.getAuditLogs(user);
  }

  @Get('notifications')
  notifications(@CurrentUser() user: AuthUserContext) {
    return this.dashboardsService.getNotifications(user);
  }
}
