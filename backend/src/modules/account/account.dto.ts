import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsObject, IsOptional, IsString, IsUrl, Length, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional() @IsString() @Length(2, 100) name?: string;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(500) avatarUrl?: string;
}

export class ChangePasswordDto {
  @IsString() @MinLength(1) current: string;
  @IsString() @MinLength(8) @MaxLength(128) next: string;
}

export class PreferencesDto {
  @IsObject() preferences: Record<string, unknown>;
}

export class UpdateOrganizationDto {
  @IsOptional() @IsString() @Length(2, 120) name?: string;
  @IsOptional() @IsString() @Length(3, 3) defaultCurrency?: string;
  @IsOptional() @IsString() @MaxLength(60) timezone?: string;
  @IsOptional() @IsUrl({ require_protocol: true }) logoUrl?: string;
  @IsOptional() @IsInt() @Min(0) @Max(3) onboardingStep?: number;
}

export class InviteDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)) @IsEmail() email: string;
  @IsIn(['MANAGER', 'VIEWER', 'OWNER']) role: 'OWNER' | 'MANAGER' | 'VIEWER';
}

export class MemberRoleDto {
  @IsIn(['MANAGER', 'VIEWER', 'OWNER']) role: 'OWNER' | 'MANAGER' | 'VIEWER';
}

export class CreateApiKeyDto {
  @IsString() @Length(2, 60) name: string;
  @IsIn(['READ', 'READ_WRITE']) scope: 'READ' | 'READ_WRITE';
}
