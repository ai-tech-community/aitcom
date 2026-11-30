import { ImageResponse } from "next/og";
import { resolveCommunityTheme } from "@/lib/communities/themes/catalog";

function disc(x: number, y: number, size: number, fill: string) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: "50%",
        backgroundColor: fill,
        opacity: 0.55,
      }}
    />
  );
}

export function renderCircleCard(
  title: string,
  subtitle: string,
  community?: { themeId: string | null; logo: string | null },
) {
  const theme = resolveCommunityTheme(community?.themeId);
  const themed = theme.id !== "plain";
  const paper = themed ? theme.tokens.background : "#DFE2F7";
  const ink = themed ? theme.tokens.foreground : "#222D29";
  const soft = themed ? theme.tokens.border : "#EBF7CE";
  const deep = themed ? theme.tokens.mutedForeground : "#AFD5F2";
  const badge = theme.cover?.nameBase ?? "#BDD7E9";
  const wash = theme.scheme === "dark" ? theme.tokens.border : "#D8F2D8";
  const initials = title
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        backgroundColor: paper,
        backgroundImage: `linear-gradient(90deg, ${paper} 0%, ${paper} 12%, ${wash} 85%)`,
        color: ink,
      }}
    >
      {disc(938, -126, 440, soft)}
      {disc(964, 314, 370, deep)}
      {disc(790, 370, 148, soft)}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "absolute",
          left: 822,
          top: 124,
          width: 322,
          height: 322,
          borderRadius: "50%",
          backgroundColor: badge,
          ...(!themed && {
            backgroundImage:
              "linear-gradient(135deg, #C3CAEF, #BCDCE8 55%, #D3EDBC)",
          }),
          color: theme.cover?.nameColor ?? ink,
          fontSize: 100,
          fontWeight: 700,
        }}
      >
        {community?.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG
          <img
            src={community.logo}
            alt=""
            width={180}
            height={180}
            style={{ borderRadius: 30 }}
          />
        ) : community ? (
          initials
        ) : (
          <div
            style={{
              width: 136,
              height: 136,
              borderRadius: "50%",
              backgroundColor: paper,
            }}
          />
        )}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingLeft: 74,
          width: 762,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 34,
            fontWeight: 700,
            marginBottom: 38,
          }}
        >
          AIT<span style={{ color: "#DF591D" }}>.</span>
        </div>
        <div
          style={{
            display: "block",
            fontSize: title.length > 35 ? 60 : 78,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: "-0.04em",
            lineClamp: 3,
            wordBreak: "break-word",
          }}
        >
          {title.slice(0, 220)}
        </div>
        <div
          style={{
            display: "block",
            fontSize: 31,
            lineHeight: 1.24,
            marginTop: 22,
            lineClamp: 3,
            wordBreak: "break-word",
          }}
        >
          {subtitle.slice(0, 600)}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
