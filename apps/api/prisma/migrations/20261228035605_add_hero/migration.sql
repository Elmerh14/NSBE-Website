-- CreateTable
CREATE TABLE "hero" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "headline" TEXT NOT NULL,
    "subheadline" TEXT,
    "cta_text" TEXT,
    "cta_link" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "media_id" INTEGER NOT NULL,

    CONSTRAINT "hero_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hero_media_id_idx" ON "hero"("media_id");

-- AddForeignKey
ALTER TABLE "hero" ADD CONSTRAINT "hero_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Added by hand (Prisma's schema can't express CHECK constraints):
-- the table is a singleton, so only the row with id 1 may exist.
ALTER TABLE "hero" ADD CONSTRAINT "hero_singleton" CHECK ("id" = 1);
