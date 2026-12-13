CREATE TABLE "rwa_issuers" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rwa_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"rwa_id" text NOT NULL,
	"issuer_id" text NOT NULL,
	"symbol" text NOT NULL,
	"name" text NOT NULL,
	"mint" text NOT NULL,
	"decimals" integer,
	"token_program" text,
	"multiplier" double precision,
	"eligible" boolean DEFAULT false NOT NULL,
	"reason" text,
	"checked_at" timestamp with time zone,
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "investments" ADD COLUMN "token_id" text;--> statement-breakpoint
ALTER TABLE "investments" ADD COLUMN "issuer_id" text;--> statement-breakpoint
ALTER TABLE "rwa_tokens" ADD CONSTRAINT "rwa_tokens_issuer_id_rwa_issuers_id_fk" FOREIGN KEY ("issuer_id") REFERENCES "public"."rwa_issuers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rwa_tokens_rwa" ON "rwa_tokens" USING btree ("rwa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "rwa_tokens_mint" ON "rwa_tokens" USING btree ("mint");