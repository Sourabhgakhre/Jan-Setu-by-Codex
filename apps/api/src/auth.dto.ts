import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
export class LoginDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MinLength(12) @MaxLength(128) password!: string;
}
export class RegisterDto extends LoginDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsIn(['CITIZEN', 'INNOVATOR']) role!: 'CITIZEN' | 'INNOVATOR';
}
export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(600) bio?: string;
  @IsOptional() @IsString() @MaxLength(160) location?: string;
  @IsOptional() @IsString() @MaxLength(180) organization?: string;
  @IsOptional() @IsString() @MaxLength(240) website?: string;
}
