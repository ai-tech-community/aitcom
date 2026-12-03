import { wellFormed } from "@/lib/text-utils";
import { MATERIAL_FILE_TYPES } from "@/lib/classroom/material-rules";

export const MESSAGE_FILE_BYTES = 25 * 1024 * 1024;
export const MESSAGE_FILE_COUNT = 4;
const types = {
  ...MATERIAL_FILE_TYPES,
  txt: "text/plain",
  md: "text/plain",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};
export const MESSAGE_FILE_ACCEPT = Object.keys(types)
  .map((ext) => "." + ext)
  .join(",");
export function messageFileType(name: string) {
  const match = /^.+\.([a-z0-9]+)$/i.exec(name);
  const ext = match?.[1]?.toLowerCase();
  if (
    !ext ||
    !Object.hasOwn(types, ext) ||
    name.length > 255 ||
    wellFormed(name) !== name ||
    /[\\/\u0000-\u001f]/u.test(name)
  )
    return null;
  const mime = types[ext as keyof typeof types];
  const kind = mime.startsWith("image/")
    ? ("photo" as const)
    : mime.startsWith("video/")
      ? ("video" as const)
      : ("file" as const);
  return { mime, kind };
}
export function messageFileKey(
  conversationId: string,
  userId: string,
  id: string,
) {
  return `private/messages/${encodeURIComponent(conversationId)}/${encodeURIComponent(userId)}/${id}`;
}
