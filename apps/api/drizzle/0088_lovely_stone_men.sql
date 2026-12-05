ALTER TABLE "workspace_wiki_page" ADD COLUMN "children_label" text;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD COLUMN "children_placement" text DEFAULT 'bottom' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_wiki_page" ADD COLUMN "children_sort" text DEFAULT 'manual' NOT NULL;