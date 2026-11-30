import { fileURLToPath } from "node:url";
import path from "path";
import { buildConfig } from "payload";
import { resolveBetterAuthBaseUrl } from "./server/better-auth/base-url";
import { formatAdminURL } from "payload/shared";
import {
  renderEmailLayout,
  escapeHtml,
  EMAIL_SENDER,
} from "./lib/email/layout";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { s3Storage } from "@payloadcms/storage-s3";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import sharp from "sharp";
import { resendAdapter } from "@payloadcms/email-resend";

import { Audiences } from "./collections/Audiences";
import { Events } from "./collections/Events";
import { Speakers } from "./collections/Speakers";
import { Articles } from "./collections/Articles";
import { ForumThreads } from "./collections/ForumThreads";
import { ForumReplies } from "./collections/ForumReplies";
import { CommunityIdeas } from "./collections/CommunityIdeas";
import { IdeaVotes } from "./collections/IdeaVotes";
import { Challenges } from "./collections/Challenges";
import { CommunityRules } from "./collections/CommunityRules";
import { Pages } from "./collections/Pages";
import { Media } from "./collections/Media";
import { Sponsors } from "./collections/Sponsors";
import { PointsBoosts } from "./collections/PointsBoosts";
import { SponsorApplications } from "./collections/SponsorApplications";
import { Jobs } from "./collections/Jobs";
import { RulesAcceptance } from "./collections/RulesAcceptance";
import { LaunchpadProjects } from "./collections/LaunchpadProjects";
import { Comments } from "./collections/Comments";
import { FeedPosts } from "./collections/FeedPosts";
import { PostReports } from "./collections/PostReports";
import { VideoUploads } from "./collections/VideoUploads";
import { FeedComments } from "./collections/FeedComments";
import { FeedLikes } from "./collections/FeedLikes";
import { CommunityTopics } from "./collections/CommunityTopics";
import { CommunityLinks } from "./collections/CommunityLinks";
import { BenchmarkCategories } from "./collections/BenchmarkCategories";
import { BenchmarkIntents } from "./collections/BenchmarkIntents";
import { BenchmarkPrompts } from "./collections/BenchmarkPrompts";
import { Brands } from "./collections/Brands";
import { BrandAliasQueue } from "./collections/BrandAliasQueue";
import { Courses } from "./collections/Courses";
import { Lessons } from "./collections/Lessons";
import { Modules } from "./collections/Modules";
import { HostedMaterials } from "./collections/HostedMaterials";
import { GalleryBatches } from "./collections/GalleryBatches";
import { GalleryItems } from "./collections/GalleryItems";
import { GalleryReports } from "./collections/GalleryReports";
import { Magazines } from "./collections/Magazines";
import { MagazineIssues } from "./collections/MagazineIssues";
import { EmailTemplates } from "./collections/EmailTemplates";
import { DatacenterFacilities } from "./collections/DatacenterFacilities";

function normalizePgSslMode(connectionString: string | undefined): string {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required");
  }

  try {
    const url = new URL(connectionString);
    const sslmode = url.searchParams.get("sslmode");

    // pg currently treats these modes as verify-full; make that explicit.
    if (
      sslmode === "prefer" ||
      sslmode === "require" ||
      sslmode === "verify-ca"
    ) {
      url.searchParams.set("sslmode", "verify-full");
      url.searchParams.delete("uselibpqcompat");
    }

    return url.toString();
  } catch {
    return connectionString;
  }
}

const payloadDatabaseUrl = normalizePgSslMode(process.env.DATABASE_URL);

export default buildConfig({
  admin: {
    user: "users",
    meta: {
      titleSuffix: " - AIT Admin",
    },
  },
  collections: [
    Audiences,
    Events,
    Speakers,
    Articles,
    ForumThreads,
    ForumReplies,
    CommunityIdeas,
    IdeaVotes,
    LaunchpadProjects,
    Comments,
    FeedPosts,
    PostReports,
    VideoUploads,
    FeedComments,
    FeedLikes,
    CommunityTopics,
    CommunityLinks,
    Challenges,
    Pages,
    Media,
    Sponsors,
    PointsBoosts,
    SponsorApplications,
    Jobs,
    RulesAcceptance,
    CommunityRules,
    BenchmarkCategories,
    BenchmarkIntents,
    BenchmarkPrompts,
    Brands,
    BrandAliasQueue,
    Courses,
    Lessons,
    Modules,
    HostedMaterials,
    GalleryBatches,
    GalleryItems,
    GalleryReports,
    Magazines,
    MagazineIssues,
    EmailTemplates,
    DatacenterFacilities,
    {
      slug: "users",
      auth: {
        forgotPassword: {
          generateEmailHTML: (args) => {
            if (!args?.req || !args.token)
              throw new Error("Missing password reset details");
            const { req, token } = args;
            const { config } = req.payload;
            const title = req.t("authentication:resetYourPassword");
            return renderEmailLayout({
              lang: req.i18n.language,
              title,
              body: `<p>${escapeHtml(req.t("authentication:youAreReceivingResetPassword"))}</p>`,
              action: {
                label: title,
                url: formatAdminURL({
                  adminRoute: config.routes.admin,
                  path: `${config.admin.routes.reset}/${token}`,
                  serverURL:
                    config.serverURL || resolveBetterAuthBaseUrl(process.env),
                }),
              },
              footer: escapeHtml(
                req.t("authentication:youDidNotRequestPassword"),
              ),
            });
          },
        },
        maxLoginAttempts: 5,
        lockTime: 15 * 60 * 1000, // 15 minutes
      },
      admin: { useAsTitle: "email" },
      fields: [
        { name: "name", type: "text" },
        {
          name: "role",
          type: "select",
          options: ["admin", "editor"],
          defaultValue: "editor",
        },
      ],
    },
  ],
  plugins: [
    s3Storage({
      collections: {
        media: {
          // Enables the prefix column. Every new file still goes in a folder,
          // never the bucket root: `media`, or a local caller's
          // `magazines/<id>`. The Media hooks apply that rule
          // (src/server/media/media-prefix.ts). The default stays "" so the
          // admin form sends no folder and Payload's duplicate-name check
          // stays global, like the `filename` unique index. Files stored
          // before the rule keep their empty or null prefix at the root.
          prefix: "",
          disablePayloadAccessControl: true,
          generateFileURL: ({ filename, prefix }) => {
            const bucket = process.env.S3_BUCKET;
            const region = process.env.S3_REGION ?? "eu-central-1";
            const parts = [prefix, filename].filter(Boolean).join("/");
            return `https://${bucket}.s3.${region}.amazonaws.com/${parts}`;
          },
        },
      },
      bucket: process.env.S3_BUCKET ?? "",
      acl: undefined,
      config: {
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
        },
        region: process.env.S3_REGION ?? "eu-central-1",
      },
    }),
  ],
  editor: lexicalEditor(),
  db: postgresAdapter({
    pool: { connectionString: payloadDatabaseUrl },
    // Production relies on migrations (push off). Local dev has no
    // base-table migration, so the schema is materialised from this config
    // via push, gated on PAYLOAD_PUSH (set by the Docker stack). See ADR-0020.
    push: process.env.PAYLOAD_PUSH === "true",
  }),
  localization: {
    locales: [
      { label: "English", code: "en" },
      { label: "Nederlands", code: "nl" },
      { label: "Français", code: "fr" },
    ],
    defaultLocale: "en",
    fallback: true,
  },
  typescript: {
    outputFile: path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "payload-types.ts",
    ),
  },
  secret:
    process.env.PAYLOAD_SECRET ??
    process.env.BETTER_AUTH_SECRET ??
    "dev-secret-change-me",
  sharp,
  email: resendAdapter({
    defaultFromAddress: "info@mailer.aitcommunity.org",
    defaultFromName: EMAIL_SENDER.name,
    apiKey: process.env.RESEND_API_KEY ?? "",
  }),
});
