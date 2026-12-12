import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
export class CreateSolutionDto {
  @IsString() @MinLength(8) @MaxLength(120) title!: string;
  @IsString() @MinLength(20) @MaxLength(240) summary!: string;
  @IsString() @MinLength(40) @MaxLength(5000) approach!: string;
}
export class ReviewSolutionDto {
  @IsString() @MinLength(10) @MaxLength(1500) reason!: string;
  @IsIn(['SELECTED', 'DECLINED', 'CHANGES_REQUESTED']) status!: 'SELECTED' | 'DECLINED' | 'CHANGES_REQUESTED';
}
