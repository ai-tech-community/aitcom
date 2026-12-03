"use client";

import { useId, useState } from "react";
import {
  ImagePlus,
  Link2,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { portfolioInput } from "@/lib/portfolio";
import { uploadSharedImage } from "@/lib/upload-shared-image";
import { BlogCoverImage } from "@/components/blog/blog-cover-image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { PortfolioPiece } from "@/server/members/portfolio";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { MY_PORTFOLIO_HREF } from "@/lib/portfolio-routes";
import { Link, useRouter } from "@/i18n/navigation";

import { useIntentDialog } from "./use-intent-dialog";

export function PieceEditor({
  piece,
  defaultOpen = false,
}: {
  piece?: PortfolioPiece;
  defaultOpen?: boolean;
}) {
  const t = useTranslations("portfolio");
  const router = useRouter();
  const save = api.portfolio.save.useMutation();
  const remove = api.portfolio.remove.useMutation();
  const [open, setOpen] = useIntentDialog(defaultOpen);
  const [pending, setPending] = useState<"upload" | "save" | "remove" | null>(
    null,
  );
  const [images, setImages] = useState(piece?.images ?? []);
  const id = useId();
  const busy = pending !== null;

  function toggle(next: boolean) {
    if (busy) return;
    if (next) setImages(piece?.images ?? []);
    setOpen(next);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const link = data.get("link");
    const videoLinks = data.get("videos");
    const input = portfolioInput.safeParse({
      id: piece?.id,
      title: data.get("title"),
      description: data.get("description"),
      link: link === "" ? null : link,
      videos: (typeof videoLinks === "string" ? videoLinks : "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
      images,
      available: data.has("available"),
      featured: data.has("featured"),
    });
    if (!input.success) {
      toast.error(
        t(
          input.error.issues.some((issue) => issue.path[0] === "videos")
            ? "videoHint"
            : "invalid",
        ),
      );
      return;
    }
    setPending("save");
    try {
      await save.mutateAsync(input.data);
      setOpen(false);
      router.refresh();
      toast.success(t("saved"), {
        action: {
          label: t("viewPortfolio"),
          onClick: () => router.push(MY_PORTFOLIO_HREF),
        },
      });
    } catch {
      toast.error(t("failed"));
    } finally {
      setPending(null);
    }
  }

  async function addImages(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || busy) return;
    if (files.length + images.length > 4) {
      toast.error(t("images"));
      return;
    }
    setPending("upload");
    try {
      for (const file of files) {
        const url = await uploadSharedImage(file, file.name);
        setImages((current) => [...current, url]);
      }
    } catch {
      toast.error(t("uploadFailed"));
    } finally {
      setPending(null);
    }
  }

  async function deletePiece() {
    if (!piece || busy || !window.confirm(t("confirm", { title: piece.title })))
      return;
    setPending("remove");
    try {
      await remove.mutateAsync({ id: piece.id });
      setOpen(false);
      router.refresh();
    } catch {
      toast.error(t("failed"));
    } finally {
      setPending(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogTrigger asChild>
        <Button
          variant={piece ? "outline" : "ink"}
          className="rounded-full shadow-none"
        >
          {piece ? <Pencil aria-hidden /> : <Plus aria-hidden />}
          {t(piece ? "edit" : "share")}
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl"
        showCloseButton={!busy}
      >
        <header className="border-b px-5 py-4 pr-12 sm:px-7 sm:py-5">
          <DialogTitle className="text-xl tracking-tight">
            {t(piece ? "edit" : "share")}
          </DialogTitle>
        </header>
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            <fieldset
              disabled={busy}
              className="grid min-w-0 gap-4 px-5 py-5 sm:px-7"
            >
              <label className="grid gap-1.5 text-sm font-medium">
                {t("title")}
                <Input
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={piece?.title}
                  className="h-10 rounded-lg shadow-none"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("description")}
                <Textarea
                  name="description"
                  required
                  maxLength={2000}
                  defaultValue={piece?.description}
                  className="min-h-20 rounded-lg shadow-none"
                />
              </label>
              <div className="space-y-2">
                {images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {images.map((src, i) => (
                      <div key={i} className="relative">
                        <BlogCoverImage
                          width={64}
                          height={64}
                          src={src}
                          alt={t("imageAlt", {
                            title: piece?.title ?? t("portfolio"),
                            number: i + 1,
                          })}
                          className="size-16 rounded-lg border object-cover"
                        />
                        <button
                          type="button"
                          aria-label={t("removeImage", { number: i + 1 })}
                          className="bg-background focus-visible:ring-ring absolute -top-1 -right-1 grid size-6 place-items-center rounded-full border shadow-sm focus-visible:ring-2"
                          onClick={() =>
                            setImages(images.filter((_, index) => index !== i))
                          }
                        >
                          <X className="size-3" aria-hidden />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {images.length < 4 && (
                  <label className="hover:bg-muted/40 focus-within:ring-ring relative flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-dashed px-3 py-2 focus-within:ring-2">
                    {pending === "upload" ? (
                      <LoaderCircle
                        className="size-5 motion-safe:animate-spin"
                        aria-hidden
                      />
                    ) : (
                      <ImagePlus
                        className="text-muted-foreground size-5"
                        aria-hidden
                      />
                    )}
                    <span>
                      <span className="block text-sm font-medium">
                        {t(pending === "upload" ? "uploading" : "addImages")}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {t("imageLimits")}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={addImages}
                      aria-label={t("addImages")}
                      className="absolute inset-0 w-full cursor-pointer opacity-0"
                    />
                  </label>
                )}
              </div>
              <div className="grid gap-1.5 text-sm font-medium">
                <label htmlFor={id + "-video-links"}>{t("videos")}</label>
                <Textarea
                  id={id + "-video-links"}
                  name="videos"
                  defaultValue={piece?.videos.join("\n")}
                  aria-describedby={id + "-videos"}
                />
                <span
                  id={id + "-videos"}
                  className="text-muted-foreground text-xs"
                >
                  {t("videoHint")}
                </span>
              </div>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("link")}
                <span className="relative block">
                  <Link2
                    className="text-muted-foreground pointer-events-none absolute top-3 left-3 size-4"
                    aria-hidden
                  />
                  <Input
                    name="link"
                    type="url"
                    dir="ltr"
                    defaultValue={piece?.link ?? ""}
                    className="h-10 rounded-lg pl-9 shadow-none"
                  />
                </span>
              </label>
              <div className="divide-y rounded-lg border px-3">
                {(["available", "featured"] as const).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <label
                      htmlFor={id + key}
                      className="grow cursor-pointer py-1 text-sm"
                    >
                      {t(key === "featured" ? "feature" : "available")}
                    </label>
                    <Switch
                      id={id + key}
                      name={key}
                      tone="ink"
                      defaultChecked={piece?.[key]}
                      disabled={busy}
                    />
                  </div>
                ))}
              </div>
              {save.error?.data?.code === "PRECONDITION_FAILED" && (
                <Link className="underline" href={PROFILE_SETTINGS_HREF}>
                  {t("setup")}
                </Link>
              )}
            </fieldset>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3 sm:px-7">
            {piece && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busy}
                className="text-muted-foreground hover:text-destructive mr-auto rounded-full"
                aria-label={t("delete")}
                title={t("delete")}
                onClick={deletePiece}
              >
                <Trash2 aria-hidden />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              className="rounded-full"
              onClick={() => toggle(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="ink"
              disabled={busy}
              className="rounded-full"
            >
              {pending === "save" && (
                <LoaderCircle
                  aria-hidden
                  className="motion-safe:animate-spin"
                />
              )}
              {t(piece ? "save" : "publish")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
