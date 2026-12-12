import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CATEGORIES, CHALLENGE_STATUSES, type Category, type ChallengeStatus } from '@jansetu/shared';
export class CreateChallengeDto {
  @IsString() @MinLength(8) @MaxLength(120) title!: string;
  @IsString() @MinLength(20) @MaxLength(240) summary!: string;
  @IsString() @MinLength(40) @MaxLength(5000) description!: string;
  @IsIn(CATEGORIES) category!: Category;
  @IsString() @MinLength(2) @MaxLength(120) location!: string;
}
export class ReviewDto {
  @IsIn(['APPROVED', 'PUBLISHED', 'CHANGES_REQUESTED', 'DECLINED']) decision!: 'APPROVED' | 'PUBLISHED' | 'CHANGES_REQUESTED' | 'DECLINED';
  @IsString() @MinLength(10) @MaxLength(1500) reason!: string;
  @IsOptional() @IsString() @MaxLength(3000) privateNotes?: string;
}
export class ChallengeStatusDto {
  @IsIn(CHALLENGE_STATUSES) status!: ChallengeStatus;
  @IsString() @MinLength(10) @MaxLength(1500) reason!: string;
  @IsOptional() @IsString() @MinLength(10) @MaxLength(3000) outcome?: string;
}
