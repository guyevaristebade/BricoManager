-- Refonte : sessions sécurisées, prêts par utilisateur, outils liés aux projets.

-- 1. Sessions. Les jetons stockés en clair disparaissent : chacun devra se reconnecter.
DROP INDEX IF EXISTS "User_refreshToken_key";
ALTER TABLE "User" DROP COLUMN IF EXISTS "refreshToken";

-- L'ancienne route PATCH /users/:id enregistrait les mots de passe en clair.
-- On efface ceux qui ne sont pas des empreintes bcrypt (ces comptes ne pouvaient déjà plus se connecter).
UPDATE "User" SET "password" = '!' WHERE "password" NOT LIKE '$2%';
-- Les e-mails sont désormais toujours en minuscules.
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

ALTER TABLE "UserProfile" DROP CONSTRAINT "UserProfile_userId_fkey";
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Catégories : fusion des doublons avant d'imposer l'unicité.
UPDATE "Tool" t SET "toolCategoryId" = k.keep
FROM (SELECT "id", min("id") OVER (PARTITION BY "categoryName") AS keep FROM "Category") k
WHERE t."toolCategoryId" = k."id" AND k."id" <> k.keep;
DELETE FROM "Category" c USING "Category" d WHERE c."categoryName" = d."categoryName" AND c."id" > d."id";
CREATE UNIQUE INDEX "Category_categoryName_key" ON "Category"("categoryName");

-- 3. Outils : photo facultative, compteur de prêts à 0 par défaut.
ALTER TABLE "Tool" ALTER COLUMN "nbLoaning" SET DEFAULT 0,
    ALTER COLUMN "toolImageUrl" DROP NOT NULL,
    ALTER COLUMN "toolPublicId" DROP NOT NULL;
ALTER TABLE "Tool" DROP CONSTRAINT "Tool_userId_fkey";
ALTER TABLE "Tool" ADD CONSTRAINT "Tool_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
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

-- 4. Prêts : un emprunteur appartient à un utilisateur.
-- Aucune route n'écrivait dans "Borrower" ; si la table contient des lignes, cette étape
-- échoue volontairement plutôt que de les attribuer au hasard.
ALTER TABLE "Borrower" ADD COLUMN "userId" TEXT NOT NULL,
    ALTER COLUMN "BorrowerAdress" DROP NOT NULL,
    ALTER COLUMN "BorrowerTel" DROP NOT NULL;
CREATE UNIQUE INDEX "Borrower_userId_BorrowerName_key" ON "Borrower"("userId", "BorrowerName");
ALTER TABLE "Borrower" ADD CONSTRAINT "Borrower_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Loan" ADD COLUMN "dueDate" TIMESTAMP(3);
CREATE INDEX "Loan_borrowerId_idx" ON "Loan"("borrowerId");
ALTER TABLE "Loan" DROP CONSTRAINT "Loan_borrowerId_fkey";
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "Borrower"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "LoanCartItem_cartId_idx" ON "LoanCartItem"("cartId");
CREATE INDEX "LoanCartItem_toolId_idx" ON "LoanCartItem"("toolId");
-- Un outil ne peut être que dans un seul prêt en cours.
CREATE UNIQUE INDEX "LoanCartItem_active_tool_key" ON "LoanCartItem"("toolId") WHERE "itemStatus" = 'LOANED';
