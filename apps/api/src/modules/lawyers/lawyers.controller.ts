import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext, PermissionCode } from '@justiceline/contracts';
import { CurrentUser, Public, RequirePermissions } from '../../common/guards/auth.guard';
import { LawyersService } from './lawyers.service';

@ApiTags('Lawyer Network, Verification, Referrals & Complaints')
@Controller('lawyers')
export class LawyersController {
  constructor(private readonly lawyersService: LawyersService) {}

  @Public()
  @Get()
  listDirectory(
    @Query('countryId') countryId?: string,
    @Query('divisionId') divisionId?: string,
    @Query('areaOfLaw') areaOfLaw?: string,
    @Query('language') language?: string,
    @Query('serviceType') serviceType?: string,
    @Query('includePending') includePending?: string,
  ) {
    return this.lawyersService.listDirectory({
      countryId,
      divisionId,
      areaOfLaw,
      language,
      serviceType,
      includePending: includePending === 'true',
    });
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LAWYER_APPLY)
  @Post('apply')
  apply(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.lawyersService.apply(user, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.LAWYER_VERIFY)
  @Post(':id/verify')
  verify(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Body() body: any) {
    return this.lawyersService.verifyLawyer(user, id, body);
  }

  @ApiBearerAuth()
  @Get('match/:caseId')
  matchForCase(@Param('caseId') caseId: string) {
    return this.lawyersService.matchLawyersForCase(caseId);
  }

  @ApiBearerAuth()
  @Post('referrals')
  createReferral(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.lawyersService.createReferral(user, body);
  }

  @ApiBearerAuth()
  @Get('referrals/mine')
  myReferrals(@CurrentUser() user: AuthUserContext) {
    return this.lawyersService.listReferralsForUser(user);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.REFERRAL_RESPOND)
  @Post('referrals/:id/respond')
  respond(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Body() body: any) {
    return this.lawyersService.respondToReferral(user, id, body);
  }

  @ApiBearerAuth()
  @Post(':id/reviews')
  submitReview(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Body() body: any) {
    return this.lawyersService.submitReview(user, id, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.COMPLAINT_SUBMIT)
  @Post(':id/complaints')
  submitComplaint(@CurrentUser() user: AuthUserContext, @Param('id') id: string, @Body() body: any) {
    return this.lawyersService.submitComplaint(user, id, body);
  }

  @ApiBearerAuth()
  @RequirePermissions(PermissionCode.COMPLAINT_REVIEW)
  @Post('complaints/:complaintId/review')
  reviewComplaint(
    @CurrentUser() user: AuthUserContext,
    @Param('complaintId') complaintId: string,
    @Body() body: any,
  ) {
    return this.lawyersService.reviewComplaint(user, complaintId, body);
  }
}
