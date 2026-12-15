CREATE TABLE "body_snapshots" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" text NOT NULL,
	"age" integer,
	"height_cm" double precision,
	"weight_kg" double precision,
	"sex" text,
	"waist_cm" double precision,
	"neck_cm" double precision,
	"activity_factor" double precision,
	"calorie_intake" double precision
);
--> statement-breakpoint
ALTER TABLE "body_snapshots" ADD CONSTRAINT "body_snapshots_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "body_snapshots_user_date_idx" ON "body_snapshots" USING btree ("user_id","date");