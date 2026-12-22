ALTER TABLE "play" ADD COLUMN "paused_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "play" ADD COLUMN "paused_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "play_status_idx" ON "play" USING btree ("status");