ALTER TABLE "workspace_wiki_page" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD COLUMN "cover_id" text;