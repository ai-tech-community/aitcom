import { memo, useMemo } from "react";
import {
  COMMUNITY_STILL_TICK,
  communityHouseFrame,
} from "@/components/ascii/community-house-scene";
import {
  ONLINE_PLACE,
  type DirectoryWant,
} from "@/server/communities/directory";

const LANDMARKS: Record<DirectoryWant, readonly string[]> = {
  meet: ["    o   o", "   /|   |\\", " __/_===_\\__", "   /|   |\\"],
  learn: [
    "   ___ ___",
    "  /__/\\__\\",
    "  |  \\/  |",
    "  |___|___|",
    "     | |",
  ],
  build: [
    "       ___",
    "  /|==|___]",
    "  ||     |",
    "  ||     J",
    "  ||   [===]",
    " _||___[___]",
  ],
  work: [
    "  __________",
    " /_/_/_/_/_/\\",
    " |  [___]  ||",
    " |__|___|__||",
    "    |   |",
  ],
};

const CONNECTED_ROOFS = [
  "   .  .  .            .",
  "   o--o--o------------o",
  "   |     |            |",
];

const CITY_ROOFS = [
  "                      _",
  "      __          _  | |",
  "   __|  |_   _   | |_| |",
  " _|       |_| |__|     |___",
];

const INK = {
  far: "text-muted-foreground/45",
  scenery: "text-foreground/85 font-semibold",
  people: "text-foreground/70",
};

/** A still streetscape built from the directory's existing public signals. */
export const DirectoryCardCover = memo(function DirectoryCardCover({
  slug,
  name,
  memberCount,
  intent,
  place,
}: {
  slug: string;
  name: string;
  memberCount: number | null;
  intent?: DirectoryWant;
  place: string | null;
}) {
  const frame = useMemo(
    () =>
      communityHouseFrame(
        slug,
        memberCount ?? 0,
        42,
        16,
        COMMUNITY_STILL_TICK,
        {
          signName: name,
          landmark: intent ? LANDMARKS[intent] : undefined,
          skyline:
            place === ONLINE_PLACE
              ? CONNECTED_ROOFS
              : place
                ? [
                    ` [${Array.from(place.replace(/\s+/g, " ").toUpperCase()).slice(0, 12).join("")}]`,
                    ...CITY_ROOFS,
                  ]
                : undefined,
        },
      ),
    [slug, name, memberCount, intent, place],
  );

  return (
    <div
      aria-hidden="true"
      data-testid={`community-art-${slug}`}
      className="border-border bg-muted/55 text-directory-cover pointer-events-none -mx-4 -mt-4 grid h-28 shrink-0 place-content-center overflow-hidden border-b font-mono select-none sm:h-32"
    >
      {(Object.keys(INK) as (keyof typeof INK)[]).map((layer) => (
        <pre
          key={layer}
          className={`col-start-1 row-start-1 font-[inherit] ${INK[layer]}`}
        >
          {frame[layer].join("\n")}
        </pre>
      ))}
    </div>
  );
});
