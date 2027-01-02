CREATE TABLE "knowledge_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_key" text NOT NULL,
	"name" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"duration_seconds" integer,
	"standalone" boolean DEFAULT false NOT NULL,
	"department" text,
	"role_keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"uploaded_by_user_id" uuid,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "knowledge_guide_files" (
	"guide_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "knowledge_guide_files_guide_id_file_id_pk" PRIMARY KEY("guide_id","file_id")
);
--> statement-breakpoint
CREATE TABLE "knowledge_guides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"department" text,
	"screen" text,
	"summary" text DEFAULT '' NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"before_start" text[] DEFAULT '{}'::text[] NOT NULL,
	"video_file_id" uuid,
	"role_keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "knowledge_progress" (
	"guide_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"done_step_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"helpful" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_progress_guide_id_user_id_pk" PRIMARY KEY("guide_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "knowledge_reads" (
	"guide_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "knowledge_reads_guide_id_user_id_day_pk" PRIMARY KEY("guide_id","user_id","day")
);
--> statement-breakpoint
CREATE TABLE "knowledge_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"text" text NOT NULL,
	"asked_by_user_id" uuid,
	"done_at" timestamp with time zone,
	"done_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "knowledge_files" ADD CONSTRAINT "knowledge_files_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_guide_files" ADD CONSTRAINT "knowledge_guide_files_guide_id_knowledge_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."knowledge_guides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_guide_files" ADD CONSTRAINT "knowledge_guide_files_file_id_knowledge_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."knowledge_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_guides" ADD CONSTRAINT "knowledge_guides_video_file_id_knowledge_files_id_fk" FOREIGN KEY ("video_file_id") REFERENCES "public"."knowledge_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_guides" ADD CONSTRAINT "knowledge_guides_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_guides" ADD CONSTRAINT "knowledge_guides_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_progress" ADD CONSTRAINT "knowledge_progress_guide_id_knowledge_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."knowledge_guides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_progress" ADD CONSTRAINT "knowledge_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_reads" ADD CONSTRAINT "knowledge_reads_guide_id_knowledge_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."knowledge_guides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_reads" ADD CONSTRAINT "knowledge_reads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_requests" ADD CONSTRAINT "knowledge_requests_asked_by_user_id_users_id_fk" FOREIGN KEY ("asked_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_requests" ADD CONSTRAINT "knowledge_requests_done_by_user_id_users_id_fk" FOREIGN KEY ("done_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "knowledge_files_department_idx" ON "knowledge_files" USING btree ("department");--> statement-breakpoint
CREATE INDEX "knowledge_guide_files_file_idx" ON "knowledge_guide_files" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "knowledge_guides_status_department_idx" ON "knowledge_guides" USING btree ("status","department");--> statement-breakpoint
CREATE INDEX "knowledge_guides_screen_idx" ON "knowledge_guides" USING btree ("screen");--> statement-breakpoint
CREATE INDEX "knowledge_reads_day_idx" ON "knowledge_reads" USING btree ("day");--> statement-breakpoint
CREATE INDEX "knowledge_requests_open_idx" ON "knowledge_requests" USING btree ("done_at","created_at");--> statement-breakpoint
-- Roles are seeded once, so the roles that run the settings get the new permission here.
INSERT INTO "role_capabilities" ("role_id", "capability")
SELECT r."id", 'knowledge.manage' FROM "roles" r
WHERE r."kind" = 'staff' AND (r."key" = 'super_admin' OR EXISTS (
  SELECT 1 FROM "role_capabilities" rc
  WHERE rc."role_id" = r."id" AND rc."capability" = 'settings.manage'))
ON CONFLICT DO NOTHING;
