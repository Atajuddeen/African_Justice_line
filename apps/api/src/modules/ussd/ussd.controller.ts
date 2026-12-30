import { Body, Controller, Header, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/guards/auth.guard';
import { UssdService } from './ussd.service';

@ApiTags('Zero-Data USSD (*384*...#) & SMS Community Helpline')
@Controller()
export class UssdController {
  constructor(private readonly ussdService: UssdService) {}

  @Public()
  @Post('ussd/webhook')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  ussdWebhook(
    @Body()
    body: {
      sessionId?: string;
      serviceCode?: string;
      phoneNumber?: string;
      text?: string;
    },
  ) {
    return this.ussdService.handleUssdWebhook(body);
  }

  @Public()
  @Post('sms/webhook')
  smsWebhook(@Body() body: { from?: string; text?: string }) {
    return this.ussdService.handleSmsWebhook(body);
  }
}
