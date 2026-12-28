import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, RoleCode } from '@justiceline/contracts';
import { CurrentUser, Public } from '../../common/guards/auth.guard';
import { AuthService } from './auth.service';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  register(
    @Body()
    body: {
      email?: string;
      phone?: string;
      password: string;
      fullName: string;
      roleCode?: RoleCode;
      countryId?: string;
      divisionId?: string;
      preferredLanguage?: string;
    },
  ) {
    return this.authService.register(body);
  }

  @Public()
  @Post('login')
  login(
    @Body() body: { identifier: string; password: string; totpCode?: string },
    @Req() req: { ip?: string },
  ) {
    return this.authService.login(body, req.ip);
  }

  @Public()
  @Post('password-reset/request')
  requestReset(@Body() body: { identifier: string }) {
    return this.authService.requestPasswordReset(body.identifier);
  }

  @Public()
  @Post('password-reset/confirm')
  confirmReset(@Body() body: { token: string; newPassword: string }) {
    return this.authService.confirmPasswordReset(body.token, body.newPassword);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUserContext) {
    return this.authService.getMe(user);
  }

  @ApiBearerAuth()
  @Post('mfa/setup')
  setupMfa(@CurrentUser() user: AuthUserContext) {
    return this.authService.setupMfa(user);
  }

  @ApiBearerAuth()
  @Post('mfa/enable')
  enableMfa(@CurrentUser() user: AuthUserContext, @Body() body: { totpCode: string }) {
    return this.authService.enableMfa(user, body.totpCode);
  }

  @ApiBearerAuth()
  @Post('logout')
  logout() {
    return { message: 'Logged out successfully. Discard your client access token.' };
  }
}
