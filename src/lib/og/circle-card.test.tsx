// @vitest-environment node
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { renderCircleCard } from "./circle-card";

describe("circle share card", () => {
  it.each([
    { title: "AIT Community", community: undefined, paper: [223, 226, 247] },
    {
      title: "Canal Makers",
      community: { themeId: "canal", logo: null },
      paper: [224, 244, 254],
    },
  ])(
    "renders the $title palette at share size",
    async ({ title, community, paper }) => {
      const response = renderCircleCard(
        title,
        "People building together",
        community,
      );
      const png = sharp(Buffer.from(await response.arrayBuffer()));
      expect(await png.metadata()).toMatchObject({
        format: "png",
        width: 1200,
        height: 630,
      });
      const corner = await png
        .clone()
        .extract({ left: 0, top: 0, width: 1, height: 1 })
        .removeAlpha()
        .raw()
        .toBuffer();
      expect([...corner]).toEqual(paper);
      const wash = await png
        .extract({ left: 920, top: 610, width: 1, height: 1 })
        .removeAlpha()
        .raw()
        .toBuffer();
      expect([...wash]).not.toEqual(paper);
    },
  );
});
