-- AlterEnum
ALTER TYPE "AccountableDepartment" ADD VALUE 'OTHER';

-- AlterEnum
ALTER TYPE "RootCause" ADD VALUE 'OTHER';

-- AlterTable
ALTER TABLE "issues" ADD COLUMN     "accountableDepartmentOther" TEXT,
ADD COLUMN     "rootCauseOther" TEXT;
