import type { Field, TextFieldSingleValidation } from "payload";
import { text } from "payload/shared";
import { carriesMedia, type PostMediaShape } from "@/lib/feed-post-rules";

export const validateFeedContent: TextFieldSingleValidation = (value, args) => {
  const item = args.siblingData as PostMediaShape & {
    isDeleted?: boolean | null;
  };
  if (item.isDeleted || (!value?.trim() && carriesMedia(item))) return true;
  return text(value, args);
};

export function feedAttachmentFields(): Field[] {
  return [
    {
      name: "images",
      type: "upload",
      relationTo: "media",
      hasMany: true,
      maxRows: 4,
      admin: {
        description:
          "The post's pictures (up to 4): feed post images its author uploaded, each described by its media alt text. Deleted when the post stops using them.",
      },
    },
    {
      name: "gif",
      type: "group",
      admin: {
        description:
          "A GIF from GIPHY, looked up by the server by its GIPHY id. A post carries one picture, video or GIF, never more.",
      },
      fields: [
        { name: "giphyId", type: "text" },
        { name: "title", type: "text" },
        { name: "mp4Url", type: "text" },
        { name: "stillUrl", type: "text" },
        { name: "width", type: "number" },
        { name: "height", type: "number" },
      ],
    },
    {
      name: "poll",
      type: "group",
      admin: {
        description:
          "A poll: the post's text is the question. Votes live in app.feed_poll_vote. A post carries pictures, a video, a GIF or a poll, never two.",
      },
      fields: [
        {
          name: "options",
          type: "array",
          maxRows: 4,
          fields: [{ name: "label", type: "text", required: true }],
        },
        { name: "closesAt", type: "date" },
      ],
    },
    {
      name: "video",
      type: "group",
      admin: { description: "Set on video posts only. See ADR-0036." },
      fields: [
        // Unique: a concurrent double-submit of the same upload cannot
        // create two posts. Postgres UNIQUE allows many NULLs (text posts).
        { name: "key", type: "text", unique: true },
        { name: "thumbnailKey", type: "text" },
        {
          name: "storage",
          type: "select",
          options: [
            { label: "Public", value: "public" },
            { label: "Private", value: "private" },
          ],
        },
        { name: "durationSeconds", type: "number" },
        { name: "width", type: "number" },
        { name: "height", type: "number" },
        { name: "bytes", type: "number" },
      ],
    },
  ];
}
