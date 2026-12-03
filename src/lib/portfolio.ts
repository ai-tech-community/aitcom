import { z } from "zod";

import { itemImageSchema } from "@/lib/magazines/item-image";

import { portfolioVideo } from "./portfolio-media";

const webUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .regex(/^https?:\/\//i);
export const portfolioInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  videos: z
    .array(webUrl.refine((value) => portfolioVideo(value) !== null))
    .max(4)
    .optional(),
  images: z.array(itemImageSchema.shape.url).max(4),
  link: webUrl.nullable(),
  available: z.boolean(),
  featured: z.boolean(),
});
