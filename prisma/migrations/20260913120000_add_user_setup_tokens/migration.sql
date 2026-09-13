-- Allow invited accounts to exist before a password is set.
ALTER TABLE "users" ALTER COLUMN "passwordHash" DROP NOT NULL;

CREATE TABLE "user_setup_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_setup_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_setup_tokens_tokenHash_key" ON "user_setup_tokens"("tokenHash");
CREATE INDEX "user_setup_tokens_userId_idx" ON "user_setup_tokens"("userId");

ALTER TABLE "user_setup_tokens"
ADD CONSTRAINT "user_setup_tokens_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
