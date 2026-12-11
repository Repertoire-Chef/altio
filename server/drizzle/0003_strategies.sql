CREATE TABLE "strategies" (
	"id" text PRIMARY KEY NOT NULL,
	"group" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"source" text NOT NULL,
	"byline" text NOT NULL,
	"backed_by" text NOT NULL,
	"risk" text NOT NULL,
	"mono" text NOT NULL,
	"note" text,
	"data" jsonb NOT NULL,
	"sort" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "strategy_metrics" (
	"strategy_id" text PRIMARY KEY NOT NULL,
	"price_usd" double precision,
	"change_1y_pct" double precision,
	"pool_usd" double precision,
	"volume_24h_usd" double precision,
	"apy_pct" double precision,
	"apy_30d_pct" double precision,
	"tvl_usd" double precision,
	"lent_pct" double precision,
	"free_usd" double precision,
	"as_of" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "strategy_metrics" ADD CONSTRAINT "strategy_metrics_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE no action ON UPDATE no action;