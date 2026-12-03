"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Images, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { BlogCoverImage } from "@/components/blog/blog-cover-image";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { ProjectMedia } from "@/lib/portfolio-media";

export function ProjectMediaGallery({
  items,
  title,
}: {
  items: ProjectMedia[];
  title: string;
}) {
  const t = useTranslations("portfolio");
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const first = items[0];
  const active = items[index] ?? first;
  if (!first || !active) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setIndex(0);
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="bg-muted relative block aspect-[2/1] w-full overflow-hidden focus-visible:ring-2 focus-visible:ring-inset"
          aria-label={t("openGallery", { title, count: items.length })}
        >
          {first.thumbnail && (
            <BlogCoverImage
              src={first.thumbnail}
              alt=""
              width={800}
              height={400}
              className="absolute inset-0 size-full object-cover"
            />
          )}
          {first.kind !== "image" && (
            <span className="absolute inset-0 grid place-items-center">
              <Play
                className="size-12 rounded-full bg-black/75 p-3 text-white"
                aria-hidden
              />
            </span>
          )}
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1 text-sm text-white">
            <Images aria-hidden className="size-4" />
            {t("galleryCount", { count: items.length })}
          </span>
        </button>
      </DialogTrigger>
      {open && (
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[95dvh] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-4xl"
        >
          <DialogTitle className="border-b px-5 py-4 pr-12 text-base font-semibold">
            {title}
          </DialogTitle>
          <div className="bg-muted mx-3 mt-3 grid min-h-44 place-items-center overflow-hidden rounded-lg last:mb-5 sm:mx-5 sm:mt-5">
            {active.kind === "image" ? (
              <BlogCoverImage
                src={active.src}
                alt={t("imageAlt", { number: index + 1, title })}
                width={1200}
                height={800}
                className="max-h-[65dvh] w-full object-contain"
              />
            ) : active.kind === "embed" ? (
              <iframe
                key={active.src}
                src={active.src}
                title={t("videoTitle", { title, number: index + 1 })}
                allow="fullscreen; picture-in-picture"
                allowFullScreen
                className="aspect-video max-h-[65dvh] w-full"
              />
            ) : (
              <video
                key={active.src}
                src={active.src}
                controls
                playsInline
                preload="metadata"
                aria-label={t("videoTitle", { title, number: index + 1 })}
                className="max-h-[65dvh] w-full"
              />
            )}
          </div>
          {items.length > 1 && (
            <>
              <div className="flex flex-wrap justify-center gap-2 px-4 py-4">
                {items.map((item, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => setIndex(i)}
                    aria-pressed={i === index}
                    aria-label={t(
                      item.kind === "image" ? "imageAlt" : "videoTitle",
                      { title, number: i + 1 },
                    )}
                    className="bg-muted aria-pressed:ring-foreground relative grid h-12 w-16 place-items-center overflow-hidden rounded-md border aria-pressed:ring-2"
                  >
                    {item.thumbnail && (
                      <BlogCoverImage
                        src={item.thumbnail}
                        width={80}
                        height={60}
                        alt=""
                        className="absolute inset-0 size-full object-cover"
                      />
                    )}
                    {item.kind !== "image" && (
                      <Play
                        aria-hidden
                        className="relative size-6 rounded-full bg-black p-1 text-white"
                      />
                    )}
                  </button>
                ))}
              </div>
              <div className="bg-muted/40 flex items-center justify-between gap-3 border-t px-4 py-2.5">
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t("prevMedia")}
                  disabled={!index}
                  onClick={() => setIndex(index - 1)}
                >
                  <ChevronLeft />
                </Button>
                <span aria-live="polite" className="text-sm">
                  {index + 1} / {items.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t("nextMedia")}
                  disabled={index >= items.length - 1}
                  onClick={() => setIndex(index + 1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
