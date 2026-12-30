import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { getSafeConfigSummary, loadAppConfig } from '@justiceline/config';
import { PrismaService } from '../../common/prisma.service';
import { Public } from '../../common/guards/auth.guard';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    const config = loadAppConfig();
    let dbStatus = 'DOWN';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbStatus = 'UP';
    } catch {
      dbStatus = 'DOWN';
    }

    const providers = await this.prisma.providerIntegration
      .findMany({
        select: { providerKey: true, displayName: true, status: true, lastCheckedAt: true },
      })
      .catch(() => []);

    const statusByKey = new Map(providers.map((p) => [p.providerKey, p.status.toLowerCase()]));
    const activeAi = ['GROQ', 'GEMINI_AI', 'OPENAI_AI', 'ANTHROPIC_AI'].find(
      (k) => statusByKey.get(k) === 'configured',
    );
    const activeVoice = [
      'VOICEBIP_VOICE',
      'AFRICAS_TALKING_VOICE',
      'NINEBITS_VOICE',
      'INFOBIP_VOICE',
      'VONAGE_VOICE',
      'TWILIO_VOICE',
    ].find((k) => statusByKey.get(k) === 'configured');

    const safeCfg = getSafeConfigSummary(config);
    const liveProviders = {
      groq: activeAi ? `configured (${activeAi})` : (config.groq.configured ? 'configured' : 'unconfigured'),
      twilio: activeVoice ? `configured (${activeVoice})` : (config.twilio.configured ? 'configured' : 'unconfigured'),
      objectStorage:
        statusByKey.get('OBJECT_STORAGE') ||
        (config.storage.mode === 's3' && config.storage.accessKey
          ? 'configured'
          : 'local-encrypted-vault'),
      translation: statusByKey.get('TRANSLATION') || (activeAi ? `via ${activeAi}` : 'unconfigured'),
      emailSmtp: statusByKey.get('EMAIL_SMTP') || 'unconfigured',
      smsGateway: statusByKey.get('SMS_GATEWAY') || 'unconfigured',
    };

    return {
      status: dbStatus === 'UP' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      database: dbStatus,
      config: {
        ...safeCfg,
        providers: liveProviders,
      },
      providers,
    };
  }
}
