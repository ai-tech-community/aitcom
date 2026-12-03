import { z } from "zod";

import { routing } from "@/i18n/routing";
import { PUBLICLY_LISTED_EVENT_STATUSES } from "@/lib/events/event-status";
import { EVENT_FORMAT_OPTIONS, EVENT_TYPES } from "@/lib/event-metadata";
import {
  STARTUP_JOBS_SORTS,
  STARTUP_WORK_TYPES,
} from "@/lib/investigations/startup-roles";
import {
  STARTUP_CATEGORY_IDS,
  STARTUP_SORT_IDS,
} from "@/lib/investigations/startups";
import {
  DIRECTORY_SORTS,
  DIRECTORY_WANTS,
} from "@/server/communities/directory";

/**
 * The public read API as data: names, paths, parameters and results.
 *
 * REST routes, the OpenAPI document, the MCP tools and the browser tools are
 * all built from this list, so they cannot describe different things. It must
 * stay free of database code: `src/server/public-api` implements it.
 */

export const PUBLIC_API_VERSION = "1.0.0";
export { PUBLIC_API_BASE_PATH } from "./base-path";
export const PUBLIC_API_PAGE_SIZE = 24;
/** Reads per minute for one address, over REST and MCP together. */
export const PUBLIC_API_READS_PER_MINUTE = 60;

/** `near` needs a visitor's position, which this API does not take. */
const COMMUNITY_SORTS = DIRECTORY_SORTS.filter((sort) => sort !== "near");

const lang = z
  .enum(routing.locales)
  .default("en")
  .describe("Language of the text: en (English), nl (Dutch) or fr (French).");
const page = z.coerce
  .number()
  .int()
  .min(1)
  .max(10_000)
  .default(1)
  .describe("Page number, starting at 1.");
const q = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .optional()
  .describe("Words to search for. Leave out to list everything.");
const slug = (what: string) =>
  z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,200}$/, "Use the slug from a search result.")
    .describe(`The ${what}'s slug, as returned by the search.`);

const url = z.string().describe("Address of the public page on this site.");

const eventSummary = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  status: z
    .enum(PUBLICLY_LISTED_EVENT_STATUSES)
    .describe("Check this: an event can be cancelled."),
  type: z.enum(EVENT_TYPES),
  format: z.enum(EVENT_FORMAT_OPTIONS).nullable(),
  date: z.string().describe("First day, ISO 8601."),
  endDate: z
    .string()
    .nullable()
    .describe("Last day when the event runs for several days."),
  startTime: z.string().nullable().describe("Local start time."),
  endTime: z.string().nullable().describe("Local end time."),
  timezone: z.string().nullable().describe("IANA time zone of the times."),
  location: z.string(),
  city: z.string().nullable(),
  country: z.string().nullable(),
  priceEurCents: z
    .number()
    .nullable()
    .describe(
      "Price in euro cents as recorded here. Null when none is recorded.",
    ),
  externalUrl: z
    .string()
    .nullable()
    .describe("The organizer's own page, when people register there."),
  url,
});

const job = z.object({
  slug: z.string(),
  title: z.string(),
  company: z.object({ slug: z.string(), name: z.string(), url }),
  location: z.string().nullable(),
  workType: z.string().nullable().describe("As written by the employer."),
  isAi: z
    .boolean()
    .nullable()
    .describe("Whether it is an AI role. Null when not classified."),
  status: z.enum(["open", "closed"]),
  postedAt: z
    .string()
    .nullable()
    .describe("When the employer published it, if known."),
  sourceUrl: z.string().describe("Where the posting was found."),
  applyUrl: z.string().nullable(),
  url,
});

const startup = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  category: z.enum(STARTUP_CATEGORY_IDS),
  homepage: z.string(),
  region: z.string().nullable(),
  country: z.string().nullable().describe("ISO 3166-1 alpha-2 code."),
  stage: z.string().nullable(),
  usesAi: z.boolean().nullable().describe("Null when not recorded."),
  openJobs: z.number().int(),
  jobsUrl: z.string().nullable(),
  verified: z.boolean().describe("The company has claimed this profile."),
  sources: z.array(z.string()).describe("Where the facts come from."),
  url,
});

const community = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  joinPolicy: z.string().describe("How people join."),
  memberCount: z
    .number()
    .int()
    .nullable()
    .describe("Null when visitors may not see it."),
  offers: z
    .array(z.enum(DIRECTORY_WANTS))
    .describe("What people come for: meet, learn, build or work."),
  nextEvent: z
    .object({
      date: z.string(),
      city: z.string().nullable(),
      online: z.boolean(),
    })
    .nullable(),
  url,
});

const pagination = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
  hasMore: z.boolean(),
});

const list = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), pagination });
const single = <T extends z.ZodType>(item: T) => z.object({ data: item });

export const PUBLIC_OPERATIONS = {
  "search-events": {
    path: "/events",
    tag: "Events",
    title: "Search events",
    description:
      "Search public AI community events. Use it to find meetups, workshops, hackathons and conferences by words, kind or country. Returns a page of events with date, place, price and link, soonest first.",
    params: {
      q,
      when: z
        .enum(["upcoming", "past"])
        .default("upcoming")
        .describe("Events still to come, or events that are over."),
      type: z.enum(EVENT_TYPES).optional().describe("Kind of event."),
      format: z
        .enum(EVENT_FORMAT_OPTIONS)
        .optional()
        .describe("Online, in person, or both."),
      country: z
        .string()
        .trim()
        .min(1)
        .max(80)
        .optional()
        .describe("Country name, for example Netherlands."),
      lang,
      page,
    },
    result: list(eventSummary),
  },
  "get-event": {
    path: "/events/{slug}",
    tag: "Events",
    title: "Get an event",
    description:
      "Get one public event by its slug. Use it after search-events when you need the full description. Cancelled and completed events are included. Returns the event's status, details, description text and the page where people register.",
    params: { slug: slug("event"), lang },
    result: single(eventSummary.extend({ description: z.string() })),
  },
  "search-jobs": {
    path: "/jobs",
    tag: "Jobs",
    title: "Search jobs",
    description:
      "Search open jobs at startups listed here. Use it to find roles by words, company, place or kind of contract. Returns a page of jobs with company, location, source and link, without the job description.",
    params: {
      q,
      company: slug("startup").optional(),
      location: z
        .string()
        .trim()
        .min(1)
        .max(240)
        .optional()
        .describe(
          'Exact location text from a result, or "remote" for remote-friendly jobs.',
        ),
      workType: z
        .enum(STARTUP_WORK_TYPES)
        .optional()
        .describe("Kind of contract."),
      ai: z
        .enum(["yes", "no"])
        .optional()
        .describe("Only AI roles, or only roles that are not AI roles."),
      sort: z
        .enum(STARTUP_JOBS_SORTS)
        .optional()
        .describe("Order. Best match when searching, else by company."),
      lang,
      page,
    },
    result: list(job),
  },
  "get-job": {
    path: "/jobs/{slug}",
    tag: "Jobs",
    title: "Get a job",
    description:
      "Get one job by its slug. Use it after search-jobs to read the full job description. Returns the role, its company, whether it is still open, the description text and the apply link.",
    params: { slug: slug("job"), lang },
    result: single(job.extend({ description: z.string().nullable() })),
  },
  "search-startups": {
    path: "/startups",
    tag: "Startups",
    title: "Search startups",
    description:
      "Search the startup directory. Use it to find companies by words, field, region or whether they are hiring. Returns a page of companies with description, homepage, open job count and the sources of the facts.",
    params: {
      q,
      category: z
        .enum(STARTUP_CATEGORY_IDS)
        .optional()
        .describe("The company's field."),
      region: z
        .string()
        .trim()
        .min(1)
        .max(120)
        .refine((region) => region.toLowerCase() !== "all", {
          message: "Leave region out to search every region.",
        })
        .optional()
        .describe("Exact region text from a result."),
      hiring: z
        .literal("yes")
        .optional()
        .describe("Only companies with open jobs."),
      ai: z
        .enum(["yes", "no"])
        .optional()
        .describe("Only companies recorded as using AI, or as not using AI."),
      sort: z.enum(STARTUP_SORT_IDS).default("newest").describe("Order."),
      lang,
      page,
    },
    result: list(startup),
  },
  "get-startup": {
    path: "/startups/{slug}",
    tag: "Startups",
    title: "Get a startup",
    description:
      "Get one startup by its slug. Use it when you already know which company you need. Returns the company's field, region, stage, homepage, open job count and the sources of the facts.",
    params: { slug: slug("startup"), lang },
    result: single(startup),
  },
  "search-communities": {
    path: "/communities",
    tag: "Communities",
    title: "Search communities",
    description:
      "Search the directory of listed communities. Use it to find groups by words, city or what people come for. Returns a page of communities with description, how to join, next event and link.",
    params: {
      q,
      place: z
        .string()
        .trim()
        .min(1)
        .max(120)
        .optional()
        .describe('City of an upcoming event, or "online".'),
      want: z
        .enum(DIRECTORY_WANTS)
        .optional()
        .describe("What to come for: meet, learn, build or work."),
      sort: z
        .enum(COMMUNITY_SORTS)
        .default("active")
        .describe("Most active, newest or largest first."),
      lang,
      page,
    },
    result: list(community),
  },
  "get-community": {
    path: "/communities/{slug}",
    tag: "Communities",
    title: "Get a community",
    description:
      "Get one listed community by its slug. Use it when you already know which community you need. Returns its description, how people join, what it offers, its next event and its link.",
    params: { slug: slug("community"), lang },
    result: single(community),
  },
} as const;

export type PublicOperationName = keyof typeof PUBLIC_OPERATIONS;

type Operation<N extends PublicOperationName> = (typeof PUBLIC_OPERATIONS)[N];
export type PublicInput<N extends PublicOperationName> = z.output<
  z.ZodObject<Operation<N>["params"]>
>;
export type PublicResult<N extends PublicOperationName> = z.output<
  Operation<N>["result"]
>;

export const PUBLIC_OPERATION_NAMES = Object.keys(
  PUBLIC_OPERATIONS,
) as PublicOperationName[];

/** Unknown parameters are refused, so a typo is not a silent full listing. */
export function publicInputSchema(name: PublicOperationName) {
  return z.strictObject(PUBLIC_OPERATIONS[name].params as z.ZodRawShape);
}

/** Input and result of every operation as JSON Schema, for MCP-like clients. */
export function publicInputJsonSchema(name: PublicOperationName) {
  return z.toJSONSchema(publicInputSchema(name), { io: "input" });
}
