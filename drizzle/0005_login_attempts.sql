CREATE SCHEMA "admin";
--> statement-breakpoint
CREATE TYPE "admin"."login_result" AS ENUM('sucesso', 'senha_invalida', 'nao_autorizado');--> statement-breakpoint
CREATE TABLE "admin"."login_attempts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	"result" "admin"."login_result" NOT NULL,
	"ip" text,
	"city" text,
	"region" text,
	"country" text,
	"user_agent" text
);
--> statement-breakpoint
CREATE INDEX "login_attempts_created_at_idx" ON "admin"."login_attempts" USING btree ("created_at" DESC NULLS LAST);