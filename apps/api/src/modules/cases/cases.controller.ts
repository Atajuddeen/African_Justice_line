import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthUserContext, CaseStatus, PermissionCode } from '@justiceline/contracts';
import { CurrentUser, Public, RequirePermissions } from '../../common/guards/auth.guard';
import { CasesService } from './cases.service';

@ApiTags('Citizen Cases, Evidence & Messaging')
@Controller('cases')
export class CasesController {
  constructor(private readonly casesService: CasesService) {}

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.CASE_CREATE)
  @Post()
  create(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.casesService.createCase(user, body);
  }

  @ApiBearerAuth()
  @Get()
  list(@CurrentUser() user: AuthUserContext, @Query('status') status?: string) {
    return this.casesService.listCases(user, status);
  }

  @ApiBearerAuth()
  @Get(':id')
  getOne(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Req() req: { ip?: string }) {
    return this.casesService.getCaseById(user, id, req.ip);
  }

  @ApiBearerAuth()
  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { status: CaseStatus; closureReason?: string; humanReviewed?: boolean },
  ) {
    return this.casesService.updateStatus(user, id, body);
  }

  @ApiBearerAuth()
  @Post(':id/consents')
  recordConsent(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { consentType: string; granted: boolean; scopeText: string },
  ) {
    return this.casesService.recordConsent(user, id, body);
  }

  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post(':id/documents')
  upload(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('description') description?: string,
  ) {
    return this.casesService.uploadDocument(user, id, file, description);
  }

  @ApiBearerAuth()
  @Get(':id/documents/:docId/link')
  getDownloadLink(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Param('docId') docId: string,
  ) {
    return this.casesService.createExpiringDownloadLink(user, id, docId);
  }

  @Public()
  @Get(':id/documents/:docId/download')
  async download(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Query('token') token: string,
    @Res() res: Response,
  ) {
    const file = await this.casesService.downloadDocumentWithToken(id, docId, token);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.send(file.buffer);
  }

  @ApiBearerAuth()
  @Post(':id/messages')
  sendMessage(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { bodyText: string; channelType?: string; originalLanguage?: string },
  ) {
    return this.casesService.sendMessage(user, id, body);
  }

  @ApiBearerAuth()
  @Post(':id/escalate')
  escalate(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { riskCategory?: string; severity?: string; reason: string; discreetContactOnly?: boolean },
  ) {
    return this.casesService.escalateToHumanSupport(user, id, body);
  }

  @Public()
  @Post('recovery')
  requestRecovery(
    @Body() body: { caseReference: string; recoveryCode: string; newChannel: string; newContact: string },
  ) {
    return this.casesService.requestCaseRecovery(body);
  }
}
