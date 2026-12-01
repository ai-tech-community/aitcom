import {
  sql,
  type MigrateDownArgs,
  type MigrateUpArgs,
} from "@payloadcms/db-postgres";
export async function up({ db }: MigrateUpArgs) {
  await db.execute(
    sql`ALTER TABLE app.portfolio_piece ADD COLUMN IF NOT EXISTS videos text[] NOT NULL DEFAULT '{}'`,
  );
}
export async function down({ db }: MigrateDownArgs) {
  await db.execute(
    sql`ALTER TABLE app.portfolio_piece DROP COLUMN IF EXISTS videos`,
  );
}
