-- CreateTable
CREATE TABLE "UserChoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "category" TEXT NOT NULL,
    "choice" TEXT NOT NULL,
    "value" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "UserChoice_userId_idx" ON "UserChoice"("userId");

-- CreateIndex
CREATE INDEX "UserChoice_category_idx" ON "UserChoice"("category");
