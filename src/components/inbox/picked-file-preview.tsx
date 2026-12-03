"use client";
import { useEffect, useState } from "react";
import { messageFileType } from "@/lib/message-files";

export function PickedFilePreview({ file }: { file: File }) {
  const kind = messageFileType(file.name)?.kind;
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (kind !== "photo" && kind !== "video") return;
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file, kind]);
  if (!src) return null;
  if (kind === "video")
    return (
      <video
        src={src}
        controls
        playsInline
        aria-label={file.name}
        className="max-h-20 max-w-36 rounded"
      />
    );
  // A local blob preview is released when its file is removed.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="size-12 rounded object-cover" />;
}
