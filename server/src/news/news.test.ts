import { describe, expect, it } from "vitest";
import { DAILY_REFRESH_MS, parseRssItems, parseYouTubeAtom } from "./service.js";

describe("CricketNewsService parsers", () => {
  it("parses ESPNcricinfo RSS with coverImages and upgrades http images to https", () => {
    const xml = `
      <rss><channel>
        <item>
          <title>India clinch thrilling T20I finale</title>
          <description><![CDATA[<b>What a finish</b> in Mumbai.]]></description>
          <coverImages>http://p.imgci.com/db/PICTURES/CMS/427100/427157.6.jpg</coverImages>
          <link>https://www.espncricinfo.com/story/india-t20i-finale</link>
          <pubDate>Sun, 27 Dec 2026 08:00:00 GMT</pubDate>
        </item>
      </channel></rss>
    `;

    const items = parseRssItems(xml, "ESPNcricinfo");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("India clinch thrilling T20I finale");
    expect(items[0].description).toBe("What a finish in Mumbai.");
    expect(items[0].imageUrl).toBe("https://p.imgci.com/db/PICTURES/CMS/427100/427157.6.jpg");
    expect(items[0].tag).toBe("T20I");
  });

  it("parses YouTube Atom feeds with real hqdefault thumbnails", () => {
    const xml = `
      <feed>
        <entry>
          <yt:videoId>Ny82Ec7MWIQ</yt:videoId>
          <title>Highlights: MCG Test Day 2</title>
          <link rel="alternate" href="https://www.youtube.com/watch?v=Ny82Ec7MWIQ"/>
          <author><name>cricket.com.au</name></author>
          <published>2026-12-27T08:35:56+00:00</published>
        </entry>
      </feed>
    `;

    const vids = parseYouTubeAtom(xml, "cricket.com.au");
    expect(vids).toHaveLength(1);
    expect(vids[0].videoId).toBe("Ny82Ec7MWIQ");
    expect(vids[0].thumbnailUrl).toBe("https://i.ytimg.com/vi/Ny82Ec7MWIQ/hqdefault.jpg");
    expect(vids[0].url).toBe("https://www.youtube.com/watch?v=Ny82Ec7MWIQ");
  });

  it("strips trailing source name from Google News items and uses a 24-hour refresh cadence", () => {
    const xml = `
      <rss><channel>
        <item>
          <title>Bumrah returns to India ODI squad - Cricbuzz</title>
          <source>Cricbuzz</source>
          <description>Fast bowler cleared for selection.</description>
          <link>https://news.google.com/rss/articles/example</link>
          <pubDate>Sun, 27 Dec 2026 09:00:00 GMT</pubDate>
        </item>
      </channel></rss>
    `;

    const items = parseRssItems(xml, "Google News");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Bumrah returns to India ODI squad");
    expect(items[0].source).toBe("Cricbuzz");
    expect(items[0].tag).toBe("ODI");
    expect(DAILY_REFRESH_MS).toBe(24 * 60 * 60 * 1000);
  });
});
