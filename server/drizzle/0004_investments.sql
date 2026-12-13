CREATE TABLE "investments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"strategy_id" text NOT NULL,
	"amount_units" bigint NOT NULL,
	"wallet_address" text NOT NULL,
	"output_mint" text,
	"output_symbol" text,
	"output_decimals" integer,
	"quoted_units" bigint,
	"received_units" bigint,
	"status" text DEFAULT 'pending' NOT NULL,
	"tx_hash" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "investments" ADD CONSTRAINT "investments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investments" ADD CONSTRAINT "investments_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "investments_user_key" ON "investments" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "investments_user_created" ON "investments" USING btree ("user_id","created_at");