ALTER TABLE "workspace_wiki_page" ADD COLUMN "icon" text;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD COLUMN "owner_id" text;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD COLUMN "tags" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD CONSTRAINT "workspace_wiki_page_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;