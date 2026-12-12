import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowWithoutSubscription, AuthUser, CurrentUser, MinRole, NoOrg, OrgId } from '../../common/decorators';
import { ChangePasswordDto, CreateApiKeyDto, InviteDto, MemberRoleDto, PreferencesDto, UpdateOrganizationDto, UpdateProfileDto } from './account.dto';
import { AccountService } from './account.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users/me')
@NoOrg()
export class UsersController {
  constructor(private readonly account: AccountService) {}

  @Patch()
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.account.updateProfile(u.id, dto);
  }

  @Patch('password')
  password(@CurrentUser() u: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.account.changePassword(u.id, dto.current, dto.next, u.sessionId);
  }

  @Patch('preferences')
  preferences(@CurrentUser() u: AuthUser, @Body() dto: PreferencesDto) {
    return this.account.setPreferences(u.id, dto.preferences);
  }

  @Get('sessions')
  sessions(@CurrentUser() u: AuthUser) {
    return this.account.sessions(u.id, u.sessionId);
  }

  @Delete('sessions')
  revokeOthers(@CurrentUser() u: AuthUser) {
    return this.account.revokeOtherSessions(u.id, u.sessionId);
  }

  @Delete('sessions/:id')
  revoke(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.account.revokeSession(u.id, id);
  }
}

@ApiTags('organizations')
@ApiBearerAuth()
@Controller('organizations/current')
@AllowWithoutSubscription()
export class OrganizationsController {
  constructor(private readonly account: AccountService) {}

  @Get()
  get(@OrgId() org: string) {
    return this.account.organization(org);
  }

  @Patch() @MinRole('OWNER')
  update(@OrgId() org: string, @Body() dto: UpdateOrganizationDto) {
    return this.account.updateOrganization(org, { ...dto });
  }

  @Get('members')
  members(@OrgId() org: string) {
    return this.account.members(org);
  }

  @Post('members') @MinRole('OWNER')
  invite(@OrgId() org: string, @CurrentUser() u: AuthUser, @Body() dto: InviteDto) {
    return this.account.invite(org, u.id, dto.email, dto.role);
  }

  @Patch('members/:id') @MinRole('OWNER')
  updateMember(@OrgId() org: string, @CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MemberRoleDto) {
    return this.account.updateMember(org, u.id, id, dto.role);
  }

  @Delete('members/:id') @MinRole('OWNER')
  removeMember(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.account.removeMember(org, id);
  }
}

@ApiTags('api-keys')
@ApiBearerAuth()
@Controller('api-keys')
@MinRole('OWNER')
export class ApiKeysController {
  constructor(private readonly account: AccountService) {}

  @Get()
  list(@OrgId() org: string) {
    return this.account.apiKeys(org);
  }

  @Post()
  create(@OrgId() org: string, @CurrentUser() u: AuthUser, @Body() dto: CreateApiKeyDto) {
    return this.account.createApiKey(org, u.id, dto.name, dto.scope);
  }

  @Delete(':id')
  revoke(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.account.revokeApiKey(org, id);
  }
}
