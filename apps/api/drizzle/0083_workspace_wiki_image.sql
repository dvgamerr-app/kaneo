CREATE TABLE "workspace_wiki_image" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"mime_type" text NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_wiki_image" ADD CONSTRAINT "workspace_wiki_image_page_id_workspace_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."workspace_wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workspace_wiki_image_page_idx" ON "workspace_wiki_image" USING btree ("page_id");