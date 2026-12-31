import { Body, Controller, Get, Header, Headers, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PermissionCode } from '@justiceline/contracts';
import { Public, RequirePermissions } from '../../common/guards/auth.guard';
import { VoiceService } from './voice.service';

@ApiTags('Telephone & Multi-Region Voice Helplines')
@Controller('voice')
export class VoiceController {
  constructor(private readonly voiceService: VoiceService) {}

  @Public()
  @Get('status')
  status() {
    return this.voiceService.getProviderStatus();
  }

  @Public()
  @Get('helplines')
  publicHelplines() {
    return this.voiceService.getPublicHelplines();
  }

  @Public()
  @Get('failover-status')
  failoverStatus() {
    return this.voiceService.getVoiceFailoverChain();
  }

  // 1. Voicebip (Nigeria Native +234 AI Voice Webhook)
  @Public()
  @Post('voicebip/webhook')
  voicebipWebhook(@Body() body: any) {
    return this.voiceService.handleRegionalJsonVoiceWebhook('VOICEBIP_VOICE', body);
  }

  // 2. 9bits Technologies (Nigeria / West Africa CPaaS Voice Webhook)
  @Public()
  @Post('9bits/webhook')
  ninebitsWebhook(@Body() body: any) {
    return this.voiceService.handleRegionalJsonVoiceWebhook('NINEBITS_VOICE', body);
  }

  // 3. Infobip Enterprise Voice Webhook
  @Public()
  @Post('infobip/webhook')
  infobipWebhook(@Body() body: any) {
    return this.voiceService.handleRegionalJsonVoiceWebhook('INFOBIP_VOICE', body);
  }

  // 4. Vonage Voice API (NCCO JSON Webhook — supports multi-turn speech & lawyer research)
  @Public()
  @Post('vonage/webhook')
  vonageWebhook(
    @Body() body: any,
    @Query('mode') mode?: string,
    @Query('lang') lang?: string,
  ) {
    return this.voiceService.handleVonageWebhook(body, mode, lang);
  }

  // Admin-Only Live Outbound AI Phone Call (Calls verified admin/lawyer handset via Vonage)
  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_MANAGE)
  @Post('admin/outbound-call')
  triggerAdminOutboundCall(
    @Req() req: { user?: any },
    @Body()
    body: {
      phoneNumber: string;
      mode?: 'LAWYER_RESEARCH' | 'EVIDENCE_PREP' | 'CITIZEN_ASSIST';
      language?: string;
    },
  ) {
    return this.voiceService.initiateAdminOutboundAiCall(req.user, body);
  }

  // Twilio Programmable Voice — Multi-Turn TwiML Webhooks
  @Public()
  @Post('twilio/webhook')
  @Header('Content-Type', 'text/xml; charset=utf-8')
  twilioWebhook(
    @Req() req: { protocol: string; headers: Record<string, string>; originalUrl: string },
    @Body() body: Record<string, string>,
    @Headers('x-twilio-signature') signature?: string,
  ) {
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const url = `${proto}://${host}${req.originalUrl}`;
    return this.voiceService.handleTwilioWebhook(url, body, signature);
  }

  @Public()
  @Post('twilio/language')
  @Header('Content-Type', 'text/xml; charset=utf-8')
  twilioLanguage(
    @Query('sid') sid: string,
    @Query('Digits') queryDigits: string,
    @Body() body: Record<string, string>,
  ) {
    return this.voiceService.handleTwilioLanguage(sid, body.Digits || queryDigits || '1');
  }

  @Public()
  @Post('twilio/turn')
  @Header('Content-Type', 'text/xml; charset=utf-8')
  twilioTurn(
    @Query('sid') sid: string,
    @Query('child') child: string,
    @Query('escalate') escalate: string,
    @Body() body: Record<string, string>,
  ) {
    return this.voiceService.handleTwilioTurn(sid, {
      SpeechResult: body.SpeechResult,
      Digits: body.Digits,
      child,
      escalate,
    });
  }

  // Africa's Talking Pan-African Voice Webhook (+234 Nigeria, +233 Ghana, +254 Kenya)
  @Public()
  @Post('africastalking/webhook')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  africasTalkingWebhook(@Body() body: Record<string, string>) {
    return this.voiceService.handleAfricasTalkingWebhook(body);
  }

  // Local Call Simulator (Mirrors Real Keypad + Voice Conversation Locally)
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
  simulatedTurn(
    @Param('sessionId') sessionId: string,
    @Body() body: { utterance?: string; digit?: string },
  ) {
    return this.voiceService.handleSimulatedTurn(sessionId, body.utterance || '', body.digit);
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

  @ApiBearerAuth()
  @Get('sessions/:sessionId/record')
  getCallRecord(@Param('sessionId') sessionId: string) {
    return this.voiceService.getCallRecordFile(sessionId);
  }
}
