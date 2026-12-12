import { IsIn } from 'class-validator';
import { ROLES, type Role } from '@jansetu/shared';
export class UpdateUserRoleDto { @IsIn(ROLES) role!: Role; }
