-- Expand the initial MVP schema without discarding existing user, challenge,
-- solution, review, or audit data.
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT NOT NULL DEFAULT '!password-reset-required';
ALTER TABLE "User" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE TABLE "UserProfile" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "bio" VARCHAR(600),
  "location" VARCHAR(160),
  "organization" VARCHAR(180),
  "website" VARCHAR(240),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UserProfile_userId_key" UNIQUE ("userId"),
  CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "UserProfile" ("id","userId","bio","location") SELECT 'profile-' || "id", "id", "bio", "location" FROM "User";
ALTER TABLE "User" DROP COLUMN "bio";
ALTER TABLE "User" DROP COLUMN "location";
CREATE TABLE "Session" (
  "id" TEXT NOT NULL, "tokenHash" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id"), CONSTRAINT "Session_tokenHash_key" UNIQUE ("tokenHash"),
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Session_userId_expiresAt_idx" ON "Session"("userId","expiresAt");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

CREATE TABLE "ChallengeCategory" (
  "id" TEXT NOT NULL, "slug" VARCHAR(48) NOT NULL, "name" VARCHAR(100) NOT NULL,
  "description" VARCHAR(300), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChallengeCategory_pkey" PRIMARY KEY ("id"), CONSTRAINT "ChallengeCategory_slug_key" UNIQUE ("slug"),
  CONSTRAINT "ChallengeCategory_name_key" UNIQUE ("name")
);
INSERT INTO "ChallengeCategory" ("id","slug","name") VALUES
 ('cat-public-spaces','PUBLIC_SPACES','Public spaces'), ('cat-water-sanitation','WATER_SANITATION','Water & sanitation'),
 ('cat-mobility','MOBILITY','Mobility'), ('cat-waste','WASTE','Waste management'), ('cat-safety','SAFETY','Community safety'),
 ('cat-accessibility','ACCESSIBILITY','Accessibility'), ('cat-education','EDUCATION','Education'), ('cat-healthcare','HEALTHCARE','Healthcare access'),
 ('cat-environment','ENVIRONMENT','Environment'), ('cat-rural-development','RURAL_DEVELOPMENT','Rural development'),
 ('cat-infrastructure','INFRASTRUCTURE','Public infrastructure'), ('cat-other','OTHER','Other');
ALTER TABLE "Challenge" ADD COLUMN "categoryId" TEXT;
ALTER TABLE "Challenge" ADD COLUMN "outcome" VARCHAR(3000);
ALTER TABLE "Challenge" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "Challenge" ADD COLUMN "closedAt" TIMESTAMP(3);
UPDATE "Challenge" SET "categoryId" = 'cat-' || lower(replace("category"::text, '_', '-'));
ALTER TABLE "Challenge" ALTER COLUMN "categoryId" SET NOT NULL;
ALTER TABLE "Challenge" DROP COLUMN "category";
DROP TYPE "Category";
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ChallengeCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Challenge_status_categoryId_createdAt_idx" ON "Challenge"("status","categoryId","createdAt");
CREATE INDEX "Challenge_location_status_idx" ON "Challenge"("location","status");
CREATE INDEX "Challenge_authorId_status_updatedAt_idx" ON "Challenge"("authorId","status","updatedAt");
UPDATE "Challenge" SET "publishedAt" = "createdAt" WHERE "status" IN ('PUBLISHED','SOLUTION_SUBMITTED','UNDER_EVALUATION','SOLUTION_SELECTED','IMPLEMENTING','OUTCOME_PUBLISHED');

CREATE TYPE "ReviewDecision" AS ENUM ('CHANGES_REQUESTED','DECLINED','APPROVED','PUBLISHED');
CREATE TYPE "EvaluationDecision" AS ENUM ('CHANGES_REQUESTED','DECLINED','SELECTED');
CREATE TYPE "SolutionStatus_new" AS ENUM ('DRAFT','SUBMITTED','UNDER_EVALUATION','CHANGES_REQUESTED','DECLINED','SELECTED');
CREATE TABLE "SolutionEvaluation" (
  "id" TEXT NOT NULL, "decision" "EvaluationDecision" NOT NULL, "reason" VARCHAR(1500) NOT NULL,
  "privateNotes" VARCHAR(3000), "score" INTEGER, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "evaluatorId" TEXT NOT NULL, "solutionId" TEXT NOT NULL,
  CONSTRAINT "SolutionEvaluation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SolutionEvaluation_evaluatorId_fkey" FOREIGN KEY ("evaluatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SolutionEvaluation_solutionId_fkey" FOREIGN KEY ("solutionId") REFERENCES "Solution"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SolutionEvaluation_score_check" CHECK ("score" IS NULL OR ("score" BETWEEN 1 AND 5))
);
INSERT INTO "SolutionEvaluation" ("id","decision","reason","privateNotes","createdAt","evaluatorId","solutionId")
SELECT 'evaluation-' || r."id", CASE WHEN r."decision" IN ('SELECTED','APPROVED','PUBLISHED') THEN 'SELECTED'::"EvaluationDecision" ELSE r."decision"::"EvaluationDecision" END,
 r."reason", r."privateNotes", r."createdAt", r."reviewerId", r."solutionId" FROM "Review" r WHERE r."solutionId" IS NOT NULL;
DELETE FROM "Review" WHERE "solutionId" IS NOT NULL;
ALTER TABLE "Solution" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Solution" ALTER COLUMN "status" TYPE "SolutionStatus_new" USING "status"::text::"SolutionStatus_new";
ALTER TABLE "Solution" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
DROP TYPE "SolutionStatus";
ALTER TYPE "SolutionStatus_new" RENAME TO "SolutionStatus";
ALTER TABLE "Solution" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Solution" ADD COLUMN "submittedAt" TIMESTAMP(3);
UPDATE "Solution" SET "submittedAt" = "createdAt" WHERE "status" <> 'DRAFT';
CREATE INDEX "Solution_challengeId_status_createdAt_idx" ON "Solution"("challengeId","status","createdAt");
CREATE INDEX "Solution_authorId_status_updatedAt_idx" ON "Solution"("authorId","status","updatedAt");

ALTER TABLE "Review" ALTER COLUMN "challengeId" SET NOT NULL;
ALTER TABLE "Review" ALTER COLUMN "decision" TYPE "ReviewDecision" USING "decision"::"ReviewDecision";
ALTER TABLE "Review" DROP COLUMN "solutionId";
CREATE INDEX "Review_challengeId_createdAt_idx" ON "Review"("challengeId","createdAt");
CREATE INDEX "Review_reviewerId_createdAt_idx" ON "Review"("reviewerId","createdAt");
CREATE INDEX "SolutionEvaluation_solutionId_createdAt_idx" ON "SolutionEvaluation"("solutionId","createdAt");
CREATE INDEX "SolutionEvaluation_evaluatorId_createdAt_idx" ON "SolutionEvaluation"("evaluatorId","createdAt");

CREATE TABLE "ChallengeActivity" (
  "id" TEXT NOT NULL, "challengeId" TEXT NOT NULL, "actorId" TEXT, "action" VARCHAR(80) NOT NULL,
  "fromStatus" "ChallengeStatus", "toStatus" "ChallengeStatus", "reason" VARCHAR(1500),
  "isPublic" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChallengeActivity_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ChallengeActivity_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChallengeActivity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "ChallengeActivity_challengeId_isPublic_createdAt_idx" ON "ChallengeActivity"("challengeId","isPublic","createdAt");
CREATE INDEX "ChallengeActivity_actorId_createdAt_idx" ON "ChallengeActivity"("actorId","createdAt");
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId","readAt","createdAt");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId","createdAt");
ALTER TABLE "AuditLog" ADD COLUMN "reason" VARCHAR(1500);
INSERT INTO "User" ("id","name","email","passwordHash","role","updatedAt")
VALUES ('system-migration','JanSetu migration system','system-migration@jansetu.local','!disabled','ADMIN',CURRENT_TIMESTAMP)
ON CONFLICT ("email") DO NOTHING;
UPDATE "AuditLog" SET "actorId" = (SELECT "id" FROM "User" WHERE "email"='system-migration@jansetu.local')
WHERE NOT EXISTS (SELECT 1 FROM "User" u WHERE u."id"="AuditLog"."actorId");
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
