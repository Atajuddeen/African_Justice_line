import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, PermissionCode } from '@justiceline/contracts';
import { CurrentUser, RequirePermissions } from '../../common/guards/auth.guard';
import { SettingsService } from './settings.service';

@ApiTags('Master Admin — APIs & System Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @RequirePermissions(PermissionCode.SYSTEM_SETTINGS_MANAGE)
  @Get('providers')
  listProviders() {
    return this.settingsService.listProvidersForAdmin();
  }

  @RequirePermissions(PermissionCode.SYSTEM_SETTINGS_MANAGE)
  @Put('providers/:providerKey')
  updateProvider(
    @CurrentUser() user: AuthUserContext,
    @Param('providerKey') providerKey: string,
    @Body() body: Record<string, any>,
  ) {
    return this.settingsService.updateProviderConfig(user, providerKey, body);
  }

  @RequirePermissions(PermissionCode.SYSTEM_SETTINGS_MANAGE)
  @Post('providers/:providerKey/test')
  testProvider(
    @CurrentUser() user: AuthUserContext,
    @Param('providerKey') providerKey: string,
  ) {
    return this.settingsService.testProviderConnection(user, providerKey);
  }

  @RequirePermissions(PermissionCode.SYSTEM_SETTINGS_MANAGE)
  @Get('system')
  listSystemSettings() {
    return this.settingsService.listSystemSettings();
  }

  @RequirePermissions(PermissionCode.SYSTEM_SETTINGS_MANAGE)
  @Patch('system')
  updateSystemSettings(
    @CurrentUser() user: AuthUserContext,
    @Body() body: { settings: Record<string, string | number | boolean> },
  ) {
    return this.settingsService.updateSystemSettings(user, body.settings);
  }
}
