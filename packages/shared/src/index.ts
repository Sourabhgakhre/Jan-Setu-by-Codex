export const ROLES = ['CITIZEN', 'INNOVATOR', 'OFFICIAL', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  CITIZEN: 'Citizen / Community Member', INNOVATOR: 'Innovator / Solution Contributor',
  OFFICIAL: 'Institutional Representative / Authorized Official', ADMIN: 'Platform Administrator',
};
export const CATEGORIES = ['PUBLIC_SPACES', 'WATER_SANITATION', 'MOBILITY', 'WASTE', 'SAFETY', 'ACCESSIBILITY', 'EDUCATION', 'HEALTHCARE', 'ENVIRONMENT', 'RURAL_DEVELOPMENT', 'INFRASTRUCTURE', 'OTHER'] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  PUBLIC_SPACES: 'Public spaces', WATER_SANITATION: 'Water & sanitation', MOBILITY: 'Mobility', WASTE: 'Waste management', SAFETY: 'Community safety', ACCESSIBILITY: 'Accessibility', EDUCATION: 'Education', HEALTHCARE: 'Healthcare access', ENVIRONMENT: 'Environment', RURAL_DEVELOPMENT: 'Rural development', INFRASTRUCTURE: 'Public infrastructure', OTHER: 'Other',
};
export const CHALLENGE_STATUSES = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'DECLINED', 'APPROVED', 'PUBLISHED', 'SOLUTION_SUBMITTED', 'UNDER_EVALUATION', 'SOLUTION_SELECTED', 'IMPLEMENTING', 'OUTCOME_PUBLISHED', 'CLOSED'] as const;
export type ChallengeStatus = (typeof CHALLENGE_STATUSES)[number];
export interface Challenge { id: string; slug: string; title: string; summary: string; description: string; category: Category; location: string; status: ChallengeStatus; createdAt: string; solutionsCount: number; impact?: string; demoMode?: boolean; }
export interface DemoUser { id: string; name: string; email: string; role: Role; profile?: { bio: string | null; location: string | null; organization: string | null; website: string | null } | null; }
export interface Solution { id: string; challengeId: string; title: string; summary: string; approach?: string; submittedBy: string; submittedAt: string; status: string; demoMode?: boolean; }
export const canReview = (role: Role) => role === 'OFFICIAL' || role === 'ADMIN';
export const canManage = (role: Role) => role === 'ADMIN';
