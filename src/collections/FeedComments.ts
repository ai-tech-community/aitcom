import type { CollectionConfig } from "payload";

import {
  feedAttachmentFields,
  validateFeedContent,
} from "./feed-attachment-fields";

import { feedPostMentionsBeforeChange } from "@/server/communities/post-mentions";
import { notifyPostAuthorAfterComment } from "@/server/communities/comment-notifications";

export const FeedComments: CollectionConfig = {
  slug: "feed-comments",
  admin: {
    useAsTitle: "content",
    defaultColumns: ["post", "authorName", "createdAt"],
    description: "Comments on community feed posts.",
  },
  // No hook keeps the post's commentCount: every write path calls
  // syncFeedPostCounters after its write. A hook that updated the post from
  // inside this create waited forever on the post row the new comment's
  // foreign key had locked.
  // Telling the post's author is a hook, so every write path does it (a
  // member's comment, an approved agent draft); it only reads the post.
  hooks: {
    beforeChange: [feedPostMentionsBeforeChange()],
    afterChange: [notifyPostAuthorAfterComment()],
  },
  fields: [
    {
      name: "post",
      type: "relationship",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      relationTo: "feed-posts" as any,
      required: true,
    },
    {
      name: "content",
      type: "text",
      required: true,
      maxLength: 1000,
      validate: validateFeedContent,
    },
    ...feedAttachmentFields(),
    { name: "mentions", type: "json", admin: { readOnly: true } },
    { name: "authorId", type: "text", required: true, index: true },
    { name: "authorName", type: "text", admin: { readOnly: true } },
    { name: "communityId", type: "text", index: true },
    {
      name: "isDeleted",
      type: "checkbox",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "isEdited",
      type: "checkbox",
      defaultValue: false,
      admin: { position: "sidebar", readOnly: true },
    },
    {
      name: "editedAt",
      type: "date",
      admin: { position: "sidebar", readOnly: true },
    },
  ],
  timestamps: true,
};
