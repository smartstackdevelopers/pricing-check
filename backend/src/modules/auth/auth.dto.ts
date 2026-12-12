import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class RegisterDto {
  @IsString() @Length(2, 100) name: string;
  @Transform(lower) @IsEmail() @MaxLength(200) email: string;
  @IsString() @Length(2, 120) company: string;
  @IsString() @MinLength(8) @MaxLength(128) password: string;
  /** Plan slug chosen on the pricing page (?plan=growth). */
  @IsOptional() @IsString() plan?: string;
  @IsOptional() @IsIn(['MONTHLY', 'YEARLY']) cycle?: 'MONTHLY' | 'YEARLY';
}

export class LoginDto {
  @Transform(lower) @IsEmail() email: string;
  @IsString() @MinLength(1) @MaxLength(128) password: string;
}

export class EmailDto {
  @Transform(lower) @IsEmail() email: string;
}

export class TokenDto {
  @IsString() @MinLength(10) token: string;
}

export class ResetPasswordDto {
  @IsString() @MinLength(10) token: string;
  @IsString() @MinLength(8) @MaxLength(128) password: string;
}

export class MfaTokenDto {
  @IsString() mfaToken: string;
}

export class MfaVerifyDto {
  @IsString() mfaToken: string;
  @IsString() @Matches(/^(\d{6}|[a-z0-9]{4}-[a-z0-9]{4})$/i, { message: 'Enter a 6-digit code or a recovery code.' }) code: string;
  @IsOptional() @IsIn(['totp', 'recovery']) kind?: 'totp' | 'recovery';
}

export class AcceptInviteDto {
  @IsString() @MinLength(10) token: string;
  @IsOptional() @IsString() @Length(2, 100) name?: string;
  @IsOptional() @IsString() @MinLength(8) @MaxLength(128) password?: string;
}
