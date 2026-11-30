"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { portfolioInput } from "@/lib/portfolio";
import { uploadSharedImage } from "@/lib/upload-shared-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PortfolioPiece } from "@/server/members/portfolio";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { Link } from "@/i18n/navigation";

export function PieceEditor({ piece }: { piece?: PortfolioPiece }) {
  const t = useTranslations("portfolio");
  const router = useRouter();
  const save = api.portfolio.save.useMutation();
  const remove = api.portfolio.remove.useMutation();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState(piece?.images ?? []);
  if (!open)
    return (
      <Button
        variant={piece ? "outline" : "default"}
        onClick={() => {
          setImages(piece?.images ?? []);
          setOpen(true);
        }}
      >
        {t(piece ? "edit" : "share")}
      </Button>
    );
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const input = portfolioInput.safeParse({
      id: piece?.id,
      title: data.get("title"),
      description: data.get("description"),
      link: data.get("link") || null,
      images,
      available: data.has("available"),
      featured: data.has("featured"),
    });
    if (!input.success) {
      toast.error(t("invalid"));
      return;
    }
    setBusy(true);
    try {
      await save.mutateAsync(input.data);
      setOpen(false);
      router.refresh();
      toast.success(t("saved"));
    } catch {
      toast.error(t("failed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="bg-card rounded-xl border p-5">
      <fieldset disabled={busy} className="space-y-4">
        <legend className="mb-3 text-lg font-semibold">
          {t(piece ? "edit" : "share")}
        </legend>
        <label className="block">
          {t("title")}
          <Input
            name="title"
            required
            maxLength={120}
            defaultValue={piece?.title}
          />
        </label>
        <label className="block">
          {t("description")}
          <Textarea
            name="description"
            required
            maxLength={2000}
            defaultValue={piece?.description}
          />
        </label>
        <label className="block">
          {t("link")}
          <Input name="link" type="url" defaultValue={piece?.link ?? ""} />
        </label>
        <div className="flex flex-wrap gap-2">
          {images.map((src, i) => (
            <div key={i}>
              <img
                src={src}
                alt=""
                className="h-16 w-24 rounded object-cover"
              />
              <button
                type="button"
                className="text-xs underline"
                onClick={() =>
                  setImages(images.filter((_, index) => index !== i))
                }
              >
                {t("removeImage", { number: i + 1 })}
              </button>
            </div>
          ))}
        </div>
        {images.length < 4 && (
          <label className="block">
            {t("images")}
            <Input
              type="file"
              accept="image/*"
              multiple
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (files.length + images.length > 4) {
                  toast.error(t("images"));
                  return;
                }
                setBusy(true);
                try {
                  for (const file of files) {
                    const url = await uploadSharedImage(file, file.name);
                    setImages((current) => [...current, url]);
                  }
                } catch {
                  toast.error(t("uploadFailed"));
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
        )}
        <label className="flex items-center gap-2">
          <input
            name="available"
            type="checkbox"
            defaultChecked={piece?.available}
          />
          {t("available")}
        </label>
        <label className="flex items-center gap-2">
          <input
            name="featured"
            type="checkbox"
            defaultChecked={piece?.featured}
          />
          {t("feature")}
        </label>
        {save.error?.data?.code === "PRECONDITION_FAILED" && (
          <Link className="underline" href={PROFILE_SETTINGS_HREF}>
            {t("setup")}
          </Link>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{t("save")}</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            {t("cancel")}
          </Button>
          {piece && (
            <Button
              type="button"
              variant="ghost"
              onClick={async () => {
                if (!window.confirm(t("confirm", { title: piece.title })))
                  return;
                setBusy(true);
                try {
                  await remove.mutateAsync({ id: piece.id });
                  setOpen(false);
                  router.refresh();
                } catch {
                  toast.error(t("failed"));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("delete")}
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
