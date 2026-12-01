// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import type { VideoSourceOption } from "../src/components/tv/TvPlayer";
import {
  extractSourcePreference,
  pickPreferredSourceIndex,
  tvSourcesForMovie,
} from "../src/lib/tv-sources";

describe("TV Player source filtering & cross-episode memory", () => {
  it("drops expired IP-bound cdn*.my.mail.ru direct MP4 URLs in tvSourcesForMovie", () => {
    const sources = tvSourcesForMovie({
      id: 1,
      stream_url:
        "https://cdn42.my.mail.ru/v/71000419.mp4?expire_at=1789887600&sign=0c293b54f4202b3bb9a7a90fbd3a39ade77089a8",
      players: [
        { lang: "vf", name: "VF · myTV", embedUrl: "https://vidmoly.biz/embed-m7p537sjy3i1.html" },
        {
          lang: "vostfr",
          name: "VOSTFR · FHD1",
          embedUrl: "https://my.mail.ru/video/embed/8161718243690545483",
        },
      ],
    });
    expect(sources.some((s) => s.url.includes("cdn42.my.mail.ru/v/"))).toBe(false);
    expect(sources[0]?.url).toBe("https://vidmoly.biz/embed-m7p537sjy3i1.html");
    expect(sources[1]?.url).toBe("https://my.mail.ru/video/embed/8161718243690545483");
  });

  it("remembers preferred source across episodes by name, lang+host, or lang", () => {
    const ep1Sources: VideoSourceOption[] = [
      { id: "1", name: "VF · myTV", type: "iframe", url: "https://vidmoly.biz/embed-ep1-vf.html" },
      { id: "2", name: "VOSTFR · FHD1", type: "iframe", url: "https://my.mail.ru/video/embed/111" },
    ];
    const ep2Sources: VideoSourceOption[] = [
      { id: "1", name: "VF · myTV", type: "iframe", url: "https://vidmoly.biz/embed-ep2-vf.html" },
      { id: "2", name: "VOSTFR · FHD1", type: "iframe", url: "https://my.mail.ru/video/embed/222" },
    ];
    const pref = extractSourcePreference(ep1Sources[1]!);
    expect(pickPreferredSourceIndex(ep2Sources, pref)).toBe(1);

    const ep3DifferentName: VideoSourceOption[] = [
      {
        id: "1",
        name: "VF · Sibnet",
        type: "iframe",
        url: "https://video.sibnet.ru/shell.php?videoid=1",
      },
      {
        id: "2",
        name: "VOSTFR · Lecteur 2",
        type: "iframe",
        url: "https://my.mail.ru/video/embed/333",
      },
    ];
    expect(pickPreferredSourceIndex(ep3DifferentName, pref)).toBe(1);
  });
});
