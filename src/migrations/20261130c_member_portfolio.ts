import {
  sql,
  type MigrateDownArgs,
  type MigrateUpArgs,
} from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs) {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS app.portfolio_piece (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id varchar(255) NOT NULL REFERENCES app.member_profile(user_id) ON DELETE CASCADE,
      title text NOT NULL, description text NOT NULL, link text, images text[] NOT NULL,
      available boolean NOT NULL DEFAULT false, featured boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS portfolio_owner_idx ON app.portfolio_piece(owner_id);
    CREATE INDEX IF NOT EXISTS portfolio_recent_idx ON app.portfolio_piece(created_at, id);
    CREATE UNIQUE INDEX IF NOT EXISTS portfolio_featured_idx ON app.portfolio_piece(owner_id) WHERE featured;
  `);
}
export async function down({ db }: MigrateDownArgs) {
  await db.execute(sql`DROP TABLE IF EXISTS app.portfolio_piece`);
}
