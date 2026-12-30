-- Refonte : sessions sécurisées, photos en base, outils liés aux projets, prêts suivis de bout en bout.

-- 1. Comptes. Les anciennes sessions disparaissent : chacun devra se reconnecter.
DROP INDEX "User_refreshToken_key";
ALTER TABLE "User" DROP COLUMN "refreshToken";

-- L'ancienne route PATCH /users/:id enregistrait les mots de passe en clair.
-- On efface ceux qui ne sont pas des empreintes bcrypt (ces comptes ne pouvaient déjà plus se connecter).
UPDATE "User" SET "password" = '!' WHERE "password" NOT LIKE '$2%';
UPDATE "User" SET "email" = lower("email");

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "previousHash" TEXT,
    "rotatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE UNIQUE INDEX "Session_previousHash_key" ON "Session"("previousHash");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Photos. Le WebP est déjà compressé : EXTERNAL évite à PostgreSQL de le recompresser pour rien.
CREATE TABLE "Image" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "thumbnail" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Image_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Image" ALTER COLUMN "data" SET STORAGE EXTERNAL, ALTER COLUMN "thumbnail" SET STORAGE EXTERNAL;
CREATE INDEX "Image_userId_idx" ON "Image"("userId");
ALTER TABLE "Image" ADD CONSTRAINT "Image_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Catégories : fusion des doublons avant d'imposer l'unicité.
UPDATE "Tool" t SET "toolCategoryId" = k.keep
FROM (SELECT "id", min("id") OVER (PARTITION BY "categoryName") AS keep FROM "Category") k
WHERE t."toolCategoryId" = k."id" AND k."id" <> k.keep;
DELETE FROM "Category" c USING "Category" d WHERE c."categoryName" = d."categoryName" AND c."id" > d."id";
CREATE UNIQUE INDEX "Category_categoryName_key" ON "Category"("categoryName");

-- 4. Inventaire : photo facultative, compteur de prêts à 0 par défaut, noms uniques par utilisateur.
ALTER TABLE "Tool" ALTER COLUMN "nbLoaning" SET DEFAULT 0,
    ALTER COLUMN "toolImageUrl" DROP NOT NULL,
    ALTER COLUMN "toolPublicId" DROP NOT NULL;
CREATE UNIQUE INDEX "Tool_userId_toolName_key" ON "Tool"("userId", "toolName");
CREATE INDEX "Tool_locationId_idx" ON "Tool"("locationId");
CREATE INDEX "Tool_toolCategoryId_idx" ON "Tool"("toolCategoryId");
CREATE UNIQUE INDEX "Location_userId_locationName_key" ON "Location"("userId", "locationName");
CREATE UNIQUE INDEX "Project_userId_projectName_key" ON "Project"("userId", "projectName");

CREATE TABLE "ProjectTool" (
    "projectId" TEXT NOT NULL,
    "toolId" TEXT NOT NULL,
    CONSTRAINT "ProjectTool_pkey" PRIMARY KEY ("projectId", "toolId")
);
CREATE INDEX "ProjectTool_toolId_idx" ON "ProjectTool"("toolId");
ALTER TABLE "ProjectTool" ADD CONSTRAINT "ProjectTool_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectTool" ADD CONSTRAINT "ProjectTool_toolId_fkey" FOREIGN KEY ("toolId") REFERENCES "Tool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. Emprunteurs : seul le prénom est obligatoire.
ALTER TABLE "Borrower" ALTER COLUMN "lastName" DROP NOT NULL,
    ALTER COLUMN "address" DROP NOT NULL,
    ALTER COLUMN "phone" DROP NOT NULL,
    ALTER COLUMN "email" DROP NOT NULL;
CREATE UNIQUE INDEX "Borrower_userId_email_key" ON "Borrower"("userId", "email");

-- 6. Prêts.
ALTER TYPE "LoanItemStatus" RENAME VALUE 'TO_BE_BORROWED' TO 'BORROWED';
ALTER TABLE "Loan" ADD COLUMN "dueDate" TIMESTAMP(3);

-- L'ancienne version laissait prêter deux fois le même outil et ne changeait pas son état.
-- On garde le prêt le plus récent, on clôt les autres, puis on aligne l'état des outils.
UPDATE "LoanItem" i SET "itemStatus" = 'RETURNED', "returnDate" = CURRENT_TIMESTAMP
FROM (SELECT "id", row_number() OVER (PARTITION BY "toolId" ORDER BY "loanDate" DESC, "id" DESC) AS rang
      FROM "LoanItem" WHERE "itemStatus"::text = 'BORROWED') r
WHERE i."id" = r."id" AND r.rang > 1;
UPDATE "Loan" l SET "loanStatus" = 'COMPLETED', "returnDate" = COALESCE("returnDate", CURRENT_TIMESTAMP)
WHERE "loanStatus" IN ('IN_PROGRESS', 'PARTIALLY_RETURNED')
  AND NOT EXISTS (SELECT 1 FROM "LoanItem" i WHERE i."loanId" = l."id" AND i."itemStatus"::text = 'BORROWED');
UPDATE "Loan" l SET "loanStatus" = 'PARTIALLY_RETURNED'
WHERE "loanStatus" = 'IN_PROGRESS'
  AND EXISTS (SELECT 1 FROM "LoanItem" i WHERE i."loanId" = l."id" AND i."itemStatus"::text <> 'BORROWED');
UPDATE "Tool" t SET "toolStatus" = CASE
    WHEN EXISTS (SELECT 1 FROM "LoanItem" i WHERE i."toolId" = t."id" AND i."itemStatus"::text = 'BORROWED')
    THEN 'BORROWED' ELSE 'AVAILABLE' END::"ToolStatus"
WHERE t."toolStatus" = 'BORROWED'
   OR EXISTS (SELECT 1 FROM "LoanItem" i WHERE i."toolId" = t."id" AND i."itemStatus"::text = 'BORROWED');

-- Un outil ne peut être que dans un seul prêt en cours.
CREATE UNIQUE INDEX "LoanItem_active_tool_key" ON "LoanItem"("toolId") WHERE "itemStatus" = 'BORROWED';
