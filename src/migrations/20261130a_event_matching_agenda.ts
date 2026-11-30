import {
  sql,
  type MigrateDownArgs,
  type MigrateUpArgs,
} from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS app.event_matching_agenda (
      event_id integer PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
      enabled boolean NOT NULL,
      event_window jsonb,
      meeting_minutes integer NOT NULL DEFAULT 10 CHECK (meeting_minutes > 0),
      attendee_ids jsonb NOT NULL,
      program jsonb NOT NULL,
      meetings jsonb NOT NULL
    );
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE IF EXISTS app.event_matching_agenda;`);
}
