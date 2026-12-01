import {
  sql,
  type MigrateDownArgs,
  type MigrateUpArgs,
} from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs) {
  await db.execute(sql`
 ALTER TYPE enum_media_purpose ADD VALUE IF NOT EXISTS 'feed-comment';
 DO $$ BEGIN
   CREATE TYPE enum_feed_comments_video_storage AS ENUM ('public','private');
 EXCEPTION WHEN duplicate_object THEN NULL; END $$;
 ALTER TABLE feed_comments
   ADD COLUMN IF NOT EXISTS mentions jsonb,
   ADD COLUMN IF NOT EXISTS gif_giphy_id varchar, ADD COLUMN IF NOT EXISTS gif_title varchar,
   ADD COLUMN IF NOT EXISTS gif_mp4_url varchar, ADD COLUMN IF NOT EXISTS gif_still_url varchar,
   ADD COLUMN IF NOT EXISTS gif_width numeric, ADD COLUMN IF NOT EXISTS gif_height numeric,
   ADD COLUMN IF NOT EXISTS poll_closes_at timestamptz(3),
   ADD COLUMN IF NOT EXISTS video_key varchar UNIQUE, ADD COLUMN IF NOT EXISTS video_thumbnail_key varchar,
   ADD COLUMN IF NOT EXISTS video_storage enum_feed_comments_video_storage,
   ADD COLUMN IF NOT EXISTS video_duration_seconds numeric, ADD COLUMN IF NOT EXISTS video_width numeric,
   ADD COLUMN IF NOT EXISTS video_height numeric, ADD COLUMN IF NOT EXISTS video_bytes numeric;
 ALTER TABLE video_uploads ADD COLUMN IF NOT EXISTS comment_post_id numeric;
 CREATE TABLE IF NOT EXISTS feed_comments_rels (
   id serial PRIMARY KEY, "order" integer, parent_id integer NOT NULL REFERENCES feed_comments(id) ON DELETE CASCADE,
   path varchar NOT NULL, media_id integer REFERENCES media(id) ON DELETE CASCADE
 );
 CREATE INDEX IF NOT EXISTS feed_comments_rels_parent_idx ON feed_comments_rels(parent_id);
 CREATE UNIQUE INDEX IF NOT EXISTS feed_comments_rels_images_media_unique ON feed_comments_rels(media_id) WHERE path = 'images';
 CREATE TABLE IF NOT EXISTS feed_comments_poll_options (
   _order integer NOT NULL, _parent_id integer NOT NULL REFERENCES feed_comments(id) ON DELETE CASCADE,
   id varchar PRIMARY KEY, label varchar NOT NULL
 );
 CREATE INDEX IF NOT EXISTS feed_comments_poll_options_parent_idx ON feed_comments_poll_options(_parent_id);
 CREATE TABLE IF NOT EXISTS app.feed_comment_poll_vote (
   id varchar(255) PRIMARY KEY, comment_id integer NOT NULL REFERENCES feed_comments(id) ON DELETE CASCADE,
   user_id varchar(255) NOT NULL REFERENCES app."user"(id) ON DELETE CASCADE,
   option_id varchar(255) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
   updated_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE UNIQUE INDEX IF NOT EXISTS feed_comment_poll_vote_post_user_idx ON app.feed_comment_poll_vote(comment_id,user_id);
 CREATE INDEX IF NOT EXISTS feed_comment_poll_vote_post_option_idx ON app.feed_comment_poll_vote(comment_id,option_id);
 `);
}

export async function down({ db }: MigrateDownArgs) {
  await db.execute(sql`
 DROP TABLE app.feed_comment_poll_vote, feed_comments_rels, feed_comments_poll_options;
 ALTER TABLE video_uploads DROP COLUMN comment_post_id;
 ALTER TABLE feed_comments DROP COLUMN mentions,
 DROP COLUMN gif_giphy_id, DROP COLUMN gif_title, DROP COLUMN gif_mp4_url, DROP COLUMN gif_still_url,
 DROP COLUMN gif_width, DROP COLUMN gif_height, DROP COLUMN poll_closes_at, DROP COLUMN video_key,
 DROP COLUMN video_thumbnail_key, DROP COLUMN video_storage, DROP COLUMN video_duration_seconds,
 DROP COLUMN video_width, DROP COLUMN video_height, DROP COLUMN video_bytes;
 DROP TYPE enum_feed_comments_video_storage;
 `);
}
