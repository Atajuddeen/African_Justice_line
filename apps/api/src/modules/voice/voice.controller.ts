import { Body, Controller, Get, Headers, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PermissionCode } from '@justiceline/contracts';
import { Public, RequirePermissions } from '../../common/guards/auth.guard';
import { VoiceService } from './voice.service';

@ApiTags('Telephone & Twilio Voice')
@Controller('voice')
export class VoiceController {
  constructor(private readonly voiceService: VoiceService) {}

  @Public()
  @Get('status')
  status() {
    return this.voiceService.getProviderStatus();
  }

  @Public()
  @Post('twilio/webhook')
  twilioWebhook(
    @Req() req: { protocol: string; headers: Record<string, string>; originalUrl: string },
    @Body() body: Record<string, string>,
    @Headers('x-twilio-signature') signature?: string,
  ) {
    const url = `${req.protocol}://${req.headers.host}${req.originalUrl}`;
    return this.voiceService.handleTwilioWebhook(url, body, signature);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_SIMULATE)
  @Post('simulate/start')
  startSimulated(
    @Body() body: { callerLabel?: string; preferredLanguage?: string; countryId?: string },
  ) {
    return this.voiceService.startSimulatedCall(body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_SIMULATE)
  @Post('simulate/:sessionId/turn')
  simulatedTurn(@Param('sessionId') sessionId: string, @Body() body: { utterance: string }) {
    return this.voiceService.handleSimulatedTurn(sessionId, body.utterance);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_SIMULATE)
  @Post('simulate/:sessionId/end')
  endSimulated(@Param('sessionId') sessionId: string) {
    return this.voiceService.endCallSession(sessionId);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_MANAGE)
  @Get('sessions')
  listSessions() {
    return this.voiceService.listRecentSessions();
  }
}
