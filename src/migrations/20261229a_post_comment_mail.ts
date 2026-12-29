// A post's author hears about comments on it, by email too (on by default).
//
// Additive only:
// - hub_mail_pref.post_comment: the member's switch. Rows stored before
//   this get true, since no one has chosen otherwise yet.
// - app.post_comment_mail_log: each comment email, claimed before sending;
//   the per-author limits count it. No foreign keys to the post or comment
//   on purpose: the email can be claimed while the comment's own save is
//   uncommitted, and a record outliving its comment is harmless.
import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-postgres";
import { sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "app"."hub_mail_pref"
      ADD COLUMN IF NOT EXISTS "post_comment" boolean DEFAULT true NOT NULL;

    CREATE TABLE IF NOT EXISTS "app"."post_comment_mail_log" (
      "id" varchar(255) PRIMARY KEY NOT NULL,
      "user_id" varchar(255) NOT NULL
        REFERENCES "app"."user"("id") ON DELETE CASCADE,
      "post_id" integer NOT NULL,
      "comment_id" integer NOT NULL,
      "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "post_comment_mail_log_uidx"
      ON "app"."post_comment_mail_log" USING btree ("user_id", "comment_id");
    CREATE INDEX IF NOT EXISTS "post_comment_mail_log_user_created_idx"
      ON "app"."post_comment_mail_log" USING btree ("user_id", "created_at");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "app"."post_comment_mail_log";
    ALTER TABLE "app"."hub_mail_pref" DROP COLUMN IF EXISTS "post_comment";
  `);
}
