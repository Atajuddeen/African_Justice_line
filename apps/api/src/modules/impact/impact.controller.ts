import { Body, Controller, Get, Header, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext } from '@justiceline/contracts';
import { CurrentUser, Public } from '../../common/guards/auth.guard';
import { ImpactService } from './impact.service';

@ApiTags('Public Impact & Measurement Dashboard')
@Controller('impact')
export class ImpactController {
  constructor(private readonly impactService: ImpactService) {}

  @Public()
  @Get('public')
  publicImpact() {
    return this.impactService.getPublicImpact();
  }

  @ApiBearerAuth()
  @Get('internal')
  internalMonitoring(@CurrentUser() user: AuthUserContext) {
    return this.impactService.getInternalMonitoring(user);
  }

  @ApiBearerAuth()
  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  exportCsv(@CurrentUser() user: AuthUserContext) {
    return this.impactService.exportCsvReport(user);
  }

  @ApiBearerAuth()
  @Post('feedback')
  feedback(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.impactService.submitFeedback(user, body);
  }
}
