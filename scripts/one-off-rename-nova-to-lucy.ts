/**
 * One-off data fix: the AI assistant "Nova" is now called "Lucy".
 *
 * Renames only the *current identity* rows:
 *   - the "Ask NOVA" community: name and description
 *   - its "Ask NOVA" sidebar link label (the link URL is left alone)
 *   - its current rules text (community_rules v3, English section)
 *   - the two agent profiles named "Nova" (name, bio, description)
 *
 * Deliberately NOT touched:
 *   - old posts, replies, articles, gallery captions and stored bylines
 *     ("Nova (AI)"): they are history written at the time
 *   - the community slug `ask-nova`: invite links (/invite/ask-nova) are
 *     already shared and would break
 *   - URLs such as https://nova.getmovestudio.com: an outside site
 *   - the logo/banner images and their alt text: the picture itself says
 *     NOVA, so the alt text changes when a new image is uploaded
 *
 * Dry run (prints before/after, writes nothing):
 *   pnpm exec tsx --env-file=.env scripts/one-off-rename-nova-to-lucy.ts
 *
 * Apply (one transaction; all rows or none):
 *   pnpm exec tsx --env-file=.env scripts/one-off-rename-nova-to-lucy.ts --write
 *
 * Idempotent: a second run finds nothing to change. Each write checks the
 * row still holds the value read a moment before, so a concurrent edit
 * aborts the whole run instead of being overwritten.
 */
import { Client } from "@neondatabase/serverless";

const COMMUNITY_ID = "8db77e95-de1a-4d72-9208-0e78aa33c180";
const COMMUNITY_LINK_ID = 8;
const RULES_SECTION_LOCALE_ID = 33;
const AGENT_PROFILE_IDS = [
  "86ec4634-3072-4fd6-8d79-6271656f0e3b",
  "12a0c52e-04b2-4375-8d4e-883eee9819dd",
];

/**
 * Replace the name as a whole word, keeping its case style
 * (Nova -> Lucy, NOVA -> LUCY). Lowercase "nova" is left alone: in this
 * data it only appears inside URLs. A word glued to a dot-and-letter
 * ("nova.getmovestudio") or preceded by "/", "." or "@" is part of a URL or
 * handle and is skipped.
 */
export function renameInText(text: string): string {
  return text.replace(
    /(?<![\p{L}\p{N}_./@-])(Nova|NOVA)(?![\p{L}\p{N}_-])(?!\.[\p{L}\p{N}])/gu,
    (word) => (word === "NOVA" ? "LUCY" : "Lucy"),
  );
}

type LexicalNode = { text?: unknown; children?: unknown };

function renameInLexical(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(renameInLexical);
  if (node === null || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as LexicalNode)) {
    out[key] =
      key === "text" && typeof value === "string"
        ? renameInText(value)
        : renameInLexical(value);
  }
  return out;
}

type Change = {
  label: string;
  table: string;
  idColumn: string;
  id: string | number;
  column: string;
  before: string;
  after: string;
  json: boolean;
};

function databaseHost(): string {
  try {
    return new URL(process.env.DATABASE_URL ?? "").host || "(unset)";
  } catch {
    return "(unparseable)";
  }
}

function textChange(
  label: string,
  table: string,
  id: string | number,
  column: string,
  value: unknown,
): Change | null {
  if (typeof value !== "string") return null;
  const after = renameInText(value);
  if (after === value) return null;
  return { label, table, idColumn: "id", id, column, before: value, after, json: false };
}

async function collectChanges(client: Client): Promise<Change[]> {
  const changes: Array<Change | null> = [];

  const community = await client.query(
    `select name, description from app.community where id = $1 and deleted_at is null`,
    [COMMUNITY_ID],
  );
  if (community.rows.length !== 1) throw new Error("Ask NOVA community not found");
  const c = community.rows[0];
  changes.push(textChange("community name", "app.community", COMMUNITY_ID, "name", c.name));
  changes.push(
    textChange("community description", "app.community", COMMUNITY_ID, "description", c.description),
  );

  const link = await client.query(
    `select label from public.community_links where id = $1 and community_id = $2`,
    [COMMUNITY_LINK_ID, COMMUNITY_ID],
  );
  if (link.rows.length !== 1) throw new Error("Ask NOVA community link not found");
  changes.push(
    textChange("community link label", "public.community_links", COMMUNITY_LINK_ID, "label", link.rows[0].label),
  );

  const rules = await client.query(
    `select l.content::text as content
       from public.community_rules_sections_locales l
       join public.community_rules_sections s on s.id = l._parent_id
       join public.community_rules r on r.id = s._parent_id
      where l.id = $1 and r.community_id = $2`,
    [RULES_SECTION_LOCALE_ID, COMMUNITY_ID],
  );
  if (rules.rows.length !== 1) throw new Error("Ask NOVA rules section not found");
  const rulesBefore: string = rules.rows[0].content;
  const rulesAfter = JSON.stringify(renameInLexical(JSON.parse(rulesBefore)));
  if (JSON.stringify(JSON.parse(rulesBefore)) !== rulesAfter) {
    changes.push({
      label: "community rules text",
      table: "public.community_rules_sections_locales",
      idColumn: "id",
      id: RULES_SECTION_LOCALE_ID,
      column: "content",
      before: rulesBefore,
      after: rulesAfter,
      json: true,
    });
  }

  for (const agentId of AGENT_PROFILE_IDS) {
    const agent = await client.query(
      `select name, bio, description from app.agent_profile where id = $1`,
      [agentId],
    );
    if (agent.rows.length !== 1) throw new Error(`Agent profile ${agentId} not found`);
    const a = agent.rows[0];
    for (const column of ["name", "bio", "description"] as const) {
      changes.push(textChange(`agent ${column}`, "app.agent_profile", agentId, column, a[column]));
    }
  }

  return changes.filter((change): change is Change => change !== null);
}

function printChange(change: Change) {
  console.log(`\n=== ${change.label}  (${change.table} ${change.id}.${change.column})`);
  if (change.json) {
    const texts = (raw: string) =>
      [...raw.matchAll(/"text":\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
    const before = texts(change.before);
    const after = texts(change.after);
    before.forEach((line, i) => {
      if (line !== after[i]) console.log(`- ${line}\n+ ${after[i]}`);
    });
    return;
  }
  console.log(`- ${change.before}\n+ ${change.after}`);
}

async function applyChange(client: Client, change: Change) {
  const [schema, table] = change.table.split(".");
  const target = `"${schema}"."${table}"`;
  const touchesUpdatedAt = change.table !== "public.community_rules_sections_locales";
  const sql = change.json
    ? `update ${target} set "${change.column}" = $1::jsonb where "${change.idColumn}" = $2 and "${change.column}"::text = $3`
    : `update ${target} set "${change.column}" = $1${touchesUpdatedAt ? ", updated_at = now()" : ""} where "${change.idColumn}" = $2 and "${change.column}" = $3`;
  const result = await client.query(sql, [change.after, change.id, change.before]);
  if (result.rowCount !== 1) {
    throw new Error(`${change.label}: row changed since it was read; nothing was written`);
  }
}

async function main() {
  const write = process.argv.includes("--write");
  console.log(`${write ? "WRITE" : "Dry run"} against database host ${databaseHost()}`);

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("begin");
    const changes = await collectChanges(client);
    changes.forEach(printChange);
    console.log(`\n${changes.length} field(s) to change.`);

    if (!write || changes.length === 0) {
      await client.query("rollback");
      if (!write && changes.length > 0) console.log("Pass --write to apply.");
      return;
    }
    for (const change of changes) await applyChange(client, change);
    await client.query("commit");
    console.log(`Committed ${changes.length} change(s).`);
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("Rename failed:", error);
  process.exit(1);
});
