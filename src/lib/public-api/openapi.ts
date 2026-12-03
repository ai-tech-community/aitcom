import { z } from "zod";

import { absoluteLocaleUrl, CANONICAL_SITE_ORIGIN } from "@/lib/metadata";
import { SITE_CONTACT_EMAIL } from "@/lib/site-organization";

import {
  PUBLIC_API_BASE_PATH,
  PUBLIC_API_READS_PER_MINUTE,
  PUBLIC_API_VERSION,
  PUBLIC_OPERATION_NAMES,
  PUBLIC_OPERATIONS,
  publicInputJsonSchema,
  type PublicOperationName,
} from "./contract";

const PROBLEM_SCHEMA = {
  type: "object",
  description: "RFC 9457 problem details.",
  required: ["type", "title", "status", "code", "detail"],
  properties: {
    type: { type: "string" },
    title: { type: "string" },
    status: { type: "integer" },
    code: { type: "string", description: "Stable code to act on." },
    detail: { type: "string", description: "What to change." },
    errors: {
      type: "array",
      items: {
        type: "object",
        required: ["parameter", "message"],
        properties: {
          parameter: { type: "string" },
          message: { type: "string" },
        },
      },
    },
  },
} as const;

const problem = (description: string) => ({
  description,
  content: {
    "application/problem+json": {
      schema: { $ref: "#/components/schemas/Problem" },
    },
  },
});

const RATE_LIMIT_HEADERS = {
  "RateLimit-Limit": {
    description: "Requests allowed per minute.",
    schema: { type: "integer" },
  },
  "RateLimit-Remaining": {
    description: "Requests left in this window.",
    schema: { type: "integer" },
  },
  "RateLimit-Reset": {
    description: "Seconds until the window starts over.",
    schema: { type: "integer" },
  },
} as const;

function withoutDialect(schema: Record<string, unknown>) {
  const rest = { ...schema };
  delete rest.$schema;
  return rest;
}

function operation(name: PublicOperationName) {
  const { path, tag, title, description, result } = PUBLIC_OPERATIONS[name];
  const input = publicInputJsonSchema(name);
  const required = new Set(input.required ?? []);
  const inPath = (param: string) => path.includes(`{${param}}`);
  const hasPathParam = path.includes("{");
  return {
    operationId: name,
    tags: [tag],
    summary: title,
    description,
    parameters: Object.entries(input.properties ?? {}).map(([param, raw]) => {
      const { description: text, ...schema } = raw as Record<string, unknown>;
      return {
        name: param,
        in: inPath(param) ? "path" : "query",
        required: inPath(param) || required.has(param),
        description: text,
        schema,
      };
    }),
    responses: {
      "200": {
        description: "The result.",
        headers: RATE_LIMIT_HEADERS,
        content: {
          "application/json": {
            schema: withoutDialect(z.toJSONSchema(result)),
          },
        },
      },
      "400": problem("A parameter is missing, unknown or not valid."),
      ...(hasPathParam ? { "404": problem("There is no such item.") } : {}),
      "429": problem("Too many requests. Wait for Retry-After seconds."),
      "503": problem("The data cannot be read right now. Try again shortly."),
    },
  };
}

export function openApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "AIT Community API",
      version: PUBLIC_API_VERSION,
      description: `Read public events, jobs, startups and communities on AIT Community. No account or key is needed. Read only. The limit is ${PUBLIC_API_READS_PER_MINUTE} requests per minute for one address.`,
      contact: { email: SITE_CONTACT_EMAIL },
      termsOfService: absoluteLocaleUrl("en", "/terms"),
    },
    externalDocs: { url: absoluteLocaleUrl("en", "/developers") },
    servers: [{ url: `${CANONICAL_SITE_ORIGIN}${PUBLIC_API_BASE_PATH}` }],
    security: [],
    tags: [
      ...new Set(PUBLIC_OPERATION_NAMES.map((n) => PUBLIC_OPERATIONS[n].tag)),
    ].map((name) => ({ name })),
    paths: Object.fromEntries(
      PUBLIC_OPERATION_NAMES.map((name) => [
        PUBLIC_OPERATIONS[name].path,
        { get: operation(name) },
      ]),
    ),
    components: { schemas: { Problem: PROBLEM_SCHEMA } },
  };
}

/** RFC 9727 API catalog. */
export function apiCatalog() {
  return {
    linkset: [
      {
        anchor: `${CANONICAL_SITE_ORIGIN}${PUBLIC_API_BASE_PATH}`,
        "service-desc": [
          {
            href: `${CANONICAL_SITE_ORIGIN}/openapi.json`,
            type: "application/vnd.oai.openapi+json",
          },
        ],
        "service-doc": [
          { href: absoluteLocaleUrl("en", "/developers"), type: "text/html" },
        ],
      },
    ],
  };
}

/** What `/api/v1` answers: every operation with its parameters. */
export function publicApiIndex() {
  return {
    name: "AIT Community API",
    version: PUBLIC_API_VERSION,
    documentation: absoluteLocaleUrl("en", "/developers"),
    openapi: `${CANONICAL_SITE_ORIGIN}/openapi.json`,
    operations: PUBLIC_OPERATION_NAMES.map((name) => {
      const { title, description, path } = PUBLIC_OPERATIONS[name];
      return {
        name,
        title,
        description,
        path: `${PUBLIC_API_BASE_PATH}${path}`,
        inputSchema: withoutDialect(publicInputJsonSchema(name)),
      };
    }),
  };
}

export type PublicApiIndex = ReturnType<typeof publicApiIndex>;
