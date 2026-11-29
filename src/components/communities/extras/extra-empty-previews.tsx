import { ChevronUp, Image as ImageIcon, Play, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

function PreviewLine({ className }: { className: string }) {
  return <span className={cn("bg-border block h-2 rounded-sm", className)} />;
}

export function GalleryEmptyPreview() {
  return (
    <div className="grid grid-cols-2 items-start gap-2 sm:grid-cols-[1fr_1.25fr_1fr] sm:gap-3">
      <div className="border-border bg-muted/65 grid h-24 place-items-center rounded-md border sm:h-36">
        <ImageIcon className="size-7" />
      </div>
      <div className="border-border bg-muted/65 grid h-32 place-items-center rounded-md border sm:h-44">
        <Play className="size-6" />
      </div>
      <div className="border-border bg-muted/65 hidden h-32 place-items-center rounded-md border sm:grid">
        <ImageIcon className="size-7" />
      </div>
    </div>
  );
}

export function IdeasEmptyPreview({ zeroVotes }: { zeroVotes: string }) {
  return (
    <div className="border-border divide-border divide-y border-y">
      {["w-1/2", "w-1/3", "w-2/5"].map((width) => (
        <div
          key={width}
          className="flex items-center gap-4 py-2.5 last:opacity-60"
        >
          <span className="border-border bg-muted/65 flex size-10 shrink-0 flex-col items-center justify-center rounded-md border font-mono text-xs">
            <ChevronUp className="size-3.5" />
            {zeroVotes}
          </span>
          <div className="w-full max-w-lg space-y-2">
            <PreviewLine className={width} />
            <PreviewLine className="w-3/4 opacity-65" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LaunchpadEmptyPreview() {
  return (
    <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
      {["w-1/2", "w-2/3", "w-1/3"].map((width, index) => (
        <div
          key={width}
          className={cn(
            "border-border overflow-hidden rounded-xl border",
            index === 1 && "hidden @xl:block",
            index === 2 && "hidden @4xl:block",
          )}
        >
          <div className="border-border bg-muted/65 h-16 border-b sm:h-20" />
          <div className="space-y-3 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="bg-muted block h-4 w-14 rounded-sm" />
              <PreviewLine className="w-12 opacity-65" />
            </div>
            <PreviewLine className={width} />
          </div>
          <div className="border-border flex gap-3 border-t px-3 py-2.5">
            <PreviewLine className="w-8 opacity-65" />
            <PreviewLine className="w-8 opacity-65" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RitualEmptyPreview() {
  return (
    <div className="border-border flex items-center justify-between gap-4 border-y py-3">
      <div className="min-w-0 space-y-2">
        <PreviewLine className="w-28 max-w-full" />
        <div className="flex items-center gap-2">
          <PreviewLine className="w-12 opacity-65" />
          <span className="bg-muted h-4 w-9 rounded-full" />
          <span className="border-border h-4 w-10 rounded-full border" />
        </div>
      </div>
      <PreviewLine className="w-10 shrink-0 opacity-65" />
    </div>
  );
}

export function ReferrerEmptyPreview() {
  return (
    <div className="border-border flex items-center gap-3 border-y py-3">
      <span className="bg-muted grid size-8 shrink-0 place-items-center rounded-full">
        <UsersRound className="size-4" />
      </span>
      <PreviewLine className="w-24" />
      <PreviewLine className="ms-auto w-12 opacity-65" />
    </div>
  );
}
