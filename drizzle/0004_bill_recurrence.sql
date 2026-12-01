ALTER TABLE "finance"."payables" ADD COLUMN "recurrence_id" uuid;--> statement-breakpoint
ALTER TABLE "finance"."receivables" ADD COLUMN "recurrence_id" uuid;--> statement-breakpoint
CREATE INDEX "payables_recurrence_idx" ON "finance"."payables" USING btree ("recurrence_id");--> statement-breakpoint
CREATE INDEX "receivables_recurrence_idx" ON "finance"."receivables" USING btree ("recurrence_id");