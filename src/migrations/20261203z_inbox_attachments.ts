import {
  sql,
  type MigrateUpArgs,
  type MigrateDownArgs,
} from "@payloadcms/db-postgres";
export async function up({ db }: MigrateUpArgs) {
  await db.execute(sql`
 ALTER TABLE app.message_attachment
   ADD COLUMN IF NOT EXISTS object_key text UNIQUE,
   ADD COLUMN IF NOT EXISTS bytes integer,
   ADD COLUMN IF NOT EXISTS options jsonb,
   ADD COLUMN IF NOT EXISTS closes_at timestamptz;
 ALTER TABLE app.message_attachment DROP CONSTRAINT IF EXISTS message_attachment_kind_chk;
 ALTER TABLE app.message_attachment ADD CONSTRAINT message_attachment_kind_chk CHECK(kind IN ('gif','photo','file','video','poll'));
 CREATE TABLE IF NOT EXISTS app.message_poll_vote (
 attachment_id varchar(255) REFERENCES app.message_attachment(id) ON DELETE CASCADE,
 user_id varchar(255) REFERENCES app."user"(id) ON DELETE CASCADE,
 choice integer NOT NULL, PRIMARY KEY(attachment_id,user_id));
 `);
}
export async function down({ db }: MigrateDownArgs) {
  await db.execute(sql`
 DROP TABLE app.message_poll_vote;
 DELETE FROM app.message_attachment WHERE kind IN ('file','video','poll') OR object_key IS NOT NULL;
 ALTER TABLE app.message_attachment DROP CONSTRAINT message_attachment_kind_chk,
 ADD CONSTRAINT message_attachment_kind_chk CHECK(kind IN ('gif','photo')),
 DROP COLUMN object_key, DROP COLUMN bytes, DROP COLUMN options, DROP COLUMN closes_at;
 `);
}
