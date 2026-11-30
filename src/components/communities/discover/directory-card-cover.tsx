import { communityColor } from "./community-color";

export function DirectoryCardCover({
  id,
  slug,
  redesigned,
}: {
  id: string;
  slug: string;
  redesigned: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid={`community-art-${slug}`}
      className={`border-border h-28 shrink-0 border-b sm:h-32 ${redesigned ? "-mx-4 -mt-4" : "-mx-6 -mt-6"}`}
      style={{ backgroundImage: communityColor(id) }}
    />
  );
}
