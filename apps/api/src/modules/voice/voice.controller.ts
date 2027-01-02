import { BadRequestException, Body, Controller, Get, Header, Headers, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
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

  // 1b. Voicebip "Bring Your Own Model" (OpenAI-compatible /chat/completions endpoint)
  // Gives JusticeLine Africa 100% direct end-to-end control of every phone turn on +234 201 350 1097
  // (14 verified Nigerian statutes, Gemini/Groq/NVIDIA specialist routing, returning-caller memory,
  //  trauma-informed empathy, named Katsina lawyers & permanent Neon Postgres Call Records).
  @Public()
  @Post(['voicebip/llm/chat/completions', 'voicebip/llm'])
  async voicebipCustomLlm(
    @Body() body: any,
    @Req() req: { headers?: Record<string, string | string[] | undefined> },
    @Res() res: any,
  ) {
    const messages: Array<{ role?: string; content?: any }> = Array.isArray(body?.messages)
      ? body.messages
      : [];
    const lastUserMsg = [...messages].reverse().find((m) => m?.role === 'user');
    const extractContent = (c: any): string => {
      if (typeof c === 'string') return c;
      if (Array.isArray(c)) {
        return c
          .map((p) => (typeof p === 'string' ? p : p?.text || ''))
          .filter(Boolean)
          .join(' ');
      }
      return '';
    };
    const userText = extractContent(lastUserMsg?.content).trim();
    const hdr = req?.headers || {};
    const callerFrom =
      body?.call?.from ||
      body?.metadata?.from ||
      body?.from ||
      body?.caller ||
      (hdr['x-caller-number'] as string) ||
      (hdr['x-voicebip-from'] as string) ||
      'unknown';
    const callId =
      body?.call?.id ||
      body?.metadata?.call_id ||
      body?.call_id ||
      (hdr['x-call-id'] as string) ||
      (hdr['x-voicebip-call-id'] as string) ||
      undefined;

    const webhookRes = await this.voiceService.handleRegionalJsonVoiceWebhook('VOICEBIP_VOICE', {
      callId,
      from: callerFrom,
      speech: userText,
    });

    const replyText = String(webhookRes?.say || 'How can JusticeLine Africa help you today?').trim();
    const modelName = String(body?.model || 'justiceline-africa-v1');
    const completionId = `chatcmpl-jl-${Date.now()}`;
    const created = Math.floor(Date.now() / 1000);

    if (body?.stream === true) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      const chunk1 = {
        id: completionId,
        object: 'chat.completion.chunk',
        created,
        model: modelName,
        choices: [{ index: 0, delta: { role: 'assistant', content: replyText }, finish_reason: null }],
      };
      const chunk2 = {
        id: completionId,
        object: 'chat.completion.chunk',
        created,
        model: modelName,
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
      };
      res.write(`data: ${JSON.stringify(chunk1)}\n\n`);
      res.write(`data: ${JSON.stringify(chunk2)}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    return res.status(200).json({
      id: completionId,
      object: 'chat.completion',
      created,
      model: modelName,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: replyText },
          finish_reason: 'stop',
        },
      ],
      usage: {
        prompt_tokens: Math.ceil(userText.length / 4),
        completion_tokens: Math.ceil(replyText.length / 4),
        total_tokens: Math.ceil((userText.length + replyText.length) / 4),
      },
    });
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

  // 4b. Automatic Zero-Drop Conference Failover Webhook (dials next same-category lawyer if busy/unanswered)
  @Public()
  @Post('vonage/conference-failover')
  vonageConferenceFailover(
    @Query() query: { conf?: string; phones?: string; attempt?: string; caseRef?: string },
    @Body() body: { status?: string },
  ) {
    return this.voiceService.handleVonageConferenceFailover(query, body);
  }

  // 4c. Instant Live Conference Bridge (connects complainer + verified lawyer into the same live conference room)
  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_MANAGE)
  @Post('conference/bridge')
  bridgeLiveConference(
    @Req() req: { user?: any },
    @Body()
    body: {
      complainerPhone: string;
      lawyerPhone: string;
      backupLawyerPhones?: string[];
      caseReference?: string;
      language?: string;
    },
  ) {
    return this.voiceService.bridgeLiveConferenceCall(req.user, body);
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

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_MANAGE)
  @Patch('sessions/:sessionId/resolution')
  updateCallResolution(
    @Param('sessionId') sessionId: string,
    @Req() req: { user?: any },
    @Body()
    body: {
      resolutionStatus: 'OPEN' | 'IN_PROGRESS' | 'ESCALATED_TO_LAWYER' | 'RESOLVED' | 'CLOSED';
      actionTaken?: string;
      resolutionNotes?: string;
      callSummary?: string;
    },
  ) {
    return this.voiceService.updateCallResolution(sessionId, req.user, body);
  }

  // Feature #1: Public Citizen Case Status Tracker (Case Reference + Last 4 Digits of Phone)
  @Public()
  @Get('case-status')
  lookupPublicCaseStatus(
    @Query('ref') ref: string,
    @Query('phoneLast4') phoneLast4: string,
  ) {
    return this.voiceService.lookupPublicCaseStatus(ref, phoneLast4);
  }

  // Feature #2: Lawyer Live Available / Busy Now Toggle
  @ApiBearerAuth()
  @Patch('lawyers/me/availability')
  toggleMyLawyerAvailability(
    @Req() req: { user?: any },
    @Body() body: { isAcceptingCases: boolean; lawyerId?: string },
  ) {
    return this.voiceService.toggleMyLawyerAvailability(req.user, body);
  }

  // Feature #3: Child-Protection 15-Minute SLA Watchdog Alerts
  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_MANAGE)
  @Get('sla-alerts')
  getChildProtectionSlaAlerts() {
    return this.voiceService.getChildProtectionSlaAlerts();
  }

  // Feature #4: One-Click Anonymised UNICEF & Government Impact CSV Export (Zero PII)
  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CALL_MANAGE)
  @Get('impact-export.csv')
  async exportImpactCsv(@Res() res: any) {
    const csv = await this.voiceService.exportAnonymisedImpactCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JusticeLine_Africa_UNICEF_Impact_Report.csv"');
    return res.send(csv);
  }

  // Human-Like Native Nigerian Voice Audio Endpoints (Gemini 2.5 Flash TTS)
  // Exact 8 kHz mono 16-bit PCM .wav — ready for Voicebip Greeting Audio URL, Vonage stream, & Twilio Play
  @Public()
  @Get('tts/greeting.wav')
  async getHumanGreetingWav(
    @Query('lang') lang: string,
    @Query('rate') rate: string,
    @Res() res: any,
  ) {
    const sampleRate: 8000 | 24000 = rate === '24000' ? 24000 : 8000;
    const text = this.voiceService.getStaticGreetingText(lang || 'en');
    const wav = await this.voiceService.synthesizeHumanSpeechWav(text, lang || 'en', sampleRate);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    return res.send(wav);
  }

  @Public()
  @Get('tts/speak.wav')
  async getSignedHumanSpeechWav(
    @Query('text') text: string,
    @Query('lang') lang: string,
    @Query('rate') rate: string,
    @Query('sig') sig: string,
    @Res() res: any,
  ) {
    const sampleRate: 8000 | 24000 = rate === '24000' ? 24000 : 8000;
    if (!this.voiceService.verifySignedTtsSignature(text || '', lang || 'en', sampleRate, sig || '')) {
      throw new BadRequestException('Invalid or expired voice audio signature.');
    }
    const wav = await this.voiceService.synthesizeHumanSpeechWav(text, lang || 'en', sampleRate);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    return res.send(wav);
  }

  @Public()
  @Post('tts/preview')
  async synthesizeWebHumanPreview(
    @Body() body: { text: string; language?: string; rate?: number },
    @Res() res: any,
  ) {
    const sampleRate: 8000 | 24000 = body?.rate === 8000 ? 8000 : 24000;
    const wav = await this.voiceService.synthesizeHumanSpeechWav(
      body?.text || '',
      body?.language || 'en',
      sampleRate,
    );
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(wav);
  }
}
