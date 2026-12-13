CREATE TABLE "sale_legs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"token_id" text NOT NULL,
	"mint" text NOT NULL,
	"in_units" bigint NOT NULL,
	"cost_units" bigint NOT NULL,
	"quoted_units" bigint,
	"received_units" bigint,
	"status" text DEFAULT 'pending' NOT NULL,
	"tx_hash" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"strategy_id" text NOT NULL,
	"wallet_address" text NOT NULL,
	"amount_units" bigint NOT NULL,
	"all" boolean DEFAULT false NOT NULL,
	"received_units" bigint,
	"status" text DEFAULT 'pending' NOT NULL,
	"reason" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sale_legs" ADD CONSTRAINT "sale_legs_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sale_legs_sale" ON "sale_legs" USING btree ("sale_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_user_key" ON "sales" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "sales_user_created" ON "sales" USING btree ("user_id","created_at");