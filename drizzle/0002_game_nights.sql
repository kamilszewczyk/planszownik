CREATE TABLE "game_night" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"location" text,
	"notes" text,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "play" ADD COLUMN "night_id" uuid;--> statement-breakpoint
ALTER TABLE "game_night" ADD CONSTRAINT "game_night_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_night_day_idx" ON "game_night" USING btree ("day");--> statement-breakpoint
ALTER TABLE "play" ADD CONSTRAINT "play_night_id_game_night_id_fk" FOREIGN KEY ("night_id") REFERENCES "public"."game_night"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "play_night_id_idx" ON "play" USING btree ("night_id");