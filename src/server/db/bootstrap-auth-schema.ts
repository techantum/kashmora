import { pgQuery } from "@/src/server/db/pg"

export const isMissingUserTableError = (error: unknown) => {
  if (!(error instanceof Error)) return false
  return error.message.includes("public.User") && error.message.includes("does not exist")
}

export const bootstrapAuthSchema = async () => {
  await pgQuery(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'UserStatus') THEN
        CREATE TYPE "UserStatus" AS ENUM ('active', 'suspended', 'deleted');
      END IF;
    END
    $$;
  `)

  await pgQuery(`
    CREATE TABLE IF NOT EXISTS "User" (
      "id" TEXT PRIMARY KEY,
      "email" TEXT NOT NULL,
      "passwordHash" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "status" "UserStatus" NOT NULL DEFAULT 'active',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `)

  await pgQuery(`CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");`)
  await pgQuery(`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "googleId" TEXT;`)
  await pgQuery(`CREATE UNIQUE INDEX IF NOT EXISTS "User_googleId_key" ON "User" ("googleId") WHERE "googleId" IS NOT NULL;`)

  await pgQuery(`
    CREATE TABLE IF NOT EXISTS "Role" (
      "id" TEXT PRIMARY KEY,
      "key" TEXT NOT NULL,
      "name" TEXT NOT NULL
    );
  `)

  await pgQuery(`CREATE UNIQUE INDEX IF NOT EXISTS "Role_key_key" ON "Role"("key");`)

  await pgQuery(`
    CREATE TABLE IF NOT EXISTS "UserRole" (
      "userId" TEXT NOT NULL,
      "roleId" TEXT NOT NULL,
      PRIMARY KEY ("userId", "roleId")
    );
  `)

  await pgQuery(`
    CREATE TABLE IF NOT EXISTS "RefreshToken" (
      "id" TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "tokenHash" TEXT NOT NULL,
      "expiresAt" TIMESTAMP(3) NOT NULL,
      "revokedAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `)

  await pgQuery(`CREATE UNIQUE INDEX IF NOT EXISTS "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");`)
}
