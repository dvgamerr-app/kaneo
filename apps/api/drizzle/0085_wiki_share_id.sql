ALTER TABLE "workspace_wiki_page" ADD COLUMN "share_id" text;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD CONSTRAINT "workspace_wiki_page_share_id_unique" UNIQUE("share_id");