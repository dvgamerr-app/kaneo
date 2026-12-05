CREATE TABLE "workspace_wiki_page" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"parent_id" text,
	"kind" text DEFAULT 'page' NOT NULL,
	"title" text NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "workspace_wiki_page_workspace_id_id_unique" UNIQUE("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD CONSTRAINT "workspace_wiki_page_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD CONSTRAINT "workspace_wiki_page_workspace_id_parent_id_workspace_wiki_page_workspace_id_id_fk" FOREIGN KEY ("workspace_id","parent_id") REFERENCES "public"."workspace_wiki_page"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workspace_wiki_page_parent_idx" ON "workspace_wiki_page" USING btree ("workspace_id","parent_id");