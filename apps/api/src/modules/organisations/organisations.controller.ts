import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUserContext } from '@justiceline/contracts';
import { CurrentUser, Public } from '../../common/guards/auth.guard';
import { OrganisationsService } from './organisations.service';

@ApiTags('Verified Organisations Directory')
@Controller('organisations')
export class OrganisationsController {
  constructor(private readonly orgsService: OrganisationsService) {}

  @Public()
  @Get()
  list(
    @Query('countryId') countryId?: string,
    @Query('serviceCategory') serviceCategory?: string,
    @Query('q') q?: string,
    @Query('includePending') includePending?: string,
  ) {
    return this.orgsService.listDirectory({
      countryId,
      serviceCategory,
      q,
      includePending: includePending === 'true',
    });
  }

  @ApiBearerAuth()
  @Post()
  register(@CurrentUser() user: AuthUserContext, @Body() body: any) {
    return this.orgsService.registerOrganisation(user, body);
  }

  @ApiBearerAuth()
  @Post(':id/verify')
  verify(
    @CurrentUser() user: AuthUserContext,
    @Param('id') id: string,
    @Body() body: { decision: 'VERIFIED' | 'REJECTED' | 'SUSPENDED'; verificationEvidence: string },
  ) {
    return this.orgsService.verifyOrganisation(user, id, body);
  }
}
