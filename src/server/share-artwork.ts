import "server-only";
import sharp from "sharp";
import { readBodyCapped, safeFetch } from "@/server/net/safe-fetch";

/** Fetch editor-typed covers through the SSRF guard; failures omit the cover. */
export async function loadShareArtwork(
  url: string | null,
  layout: "cover" | "logo",
): Promise<string | null> {
  if (!url) return null;
  try {
    const { response } = await safeFetch(url, {
      userAgent: "AIT Community share image",
      timeoutMs: 3000,
      accept: "image/*",
    });
    const type = response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase();
    if (!response.ok || !type || !/^image\/(png|jpeg|webp|gif)$/.test(type)) {
      await response.body?.cancel();
      return null;
    }
    const body = await readBodyCapped(response, 2 * 1024 * 1024);
    // Decode inside this catch: ImageResponse decodes lazily and cannot
    // read WebP data URLs. Bound decoded pixels as well as downloaded bytes.
    const image = sharp(body, { limitInputPixels: 16_000_000 });
    const { format } = await image.metadata();
    if (!format || !["png", "jpeg", "webp", "gif"].includes(format))
      return null;
    const resized =
      layout === "logo"
        ? image.resize(180, 180, { fit: "contain", background: "#ffffff" })
        : image.resize(400, 630, { fit: "cover" });
    const png = await resized.png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}
