-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE IF NOT EXISTS "FaqQuestion" (
  "id" text PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "category" text,
  "authorId" text REFERENCES "User"("id") ON DELETE SET NULL,
  "authorName" text,
  "isAnonymous" boolean DEFAULT false NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "moderationNote" text,
  "moderatedBy" text,
  "moderatedAt" timestamp(3),
  "createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS "FaqQuestion_status_createdAt_idx" ON "FaqQuestion" ("status", "createdAt");
CREATE INDEX IF NOT EXISTS "FaqQuestion_authorId_idx" ON "FaqQuestion" ("authorId", "createdAt");

CREATE TABLE IF NOT EXISTS "FaqPost" (
  "id" text PRIMARY KEY NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "title" text NOT NULL,
  "cover" text,
  "coverAlt" text,
  "coverCaption" text,
  "excerpt" text NOT NULL,
  "body" text NOT NULL,
  "contentJson" jsonb,
  "contentHtml" text,
  "tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "published" boolean DEFAULT false NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "publishedAt" timestamp(3),
  "featured" boolean DEFAULT false NOT NULL,
  "pinned" boolean DEFAULT false NOT NULL,
  "questionId" text REFERENCES "FaqQuestion"("id") ON DELETE SET NULL,
  "showAskerAnonymous" boolean DEFAULT false NOT NULL,
  "seoTitle" text,
  "seoDescription" text,
  "ogImage" text,
  "noindex" boolean DEFAULT false NOT NULL,
  "readingMinutes" integer DEFAULT 1 NOT NULL,
  "wordCount" integer DEFAULT 0 NOT NULL,
  "authorId" text NOT NULL REFERENCES "User"("id"),
  "createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS "FaqPost_published_publishedAt_idx" ON "FaqPost" ("published", "publishedAt");
CREATE INDEX IF NOT EXISTS "FaqPost_status_idx" ON "FaqPost" ("status");
CREATE INDEX IF NOT EXISTS "FaqPost_questionId_idx" ON "FaqPost" ("questionId");
