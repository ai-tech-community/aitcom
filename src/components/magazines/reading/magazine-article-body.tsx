import { LexicalRenderer } from "@/lib/lexical";
import { cn } from "@/lib/utils";

import { EditorialImage } from "./editorial-image";

/** The same text and editorial blocks in the issue and in editorial review. */
export function MagazineArticleBody({ content }: { content: unknown }) {
  return (
    <div className="magazine-article-body">
      <LexicalRenderer content={content} editorial />
    </div>
  );
}

export function MagazineArticleFigure({
  src,
  editorial,
}: {
  src: string;
  editorial: boolean;
}) {
  return (
    <div
      className={cn(
        "bg-secondary relative aspect-[3/2] w-full overflow-hidden sm:aspect-[2/1]",
        editorial && "magazine-article-figure",
      )}
    >
      <EditorialImage
        src={src}
        alt=""
        fill
        priority
        sizes="100vw"
        className="magazine-article-media object-cover"
      />
    </div>
  );
}
