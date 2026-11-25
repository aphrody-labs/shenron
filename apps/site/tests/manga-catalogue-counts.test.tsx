// SPDX-License-Identifier: Apache-2.0
import { expect, mock, test } from "bun:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fr from "../messages/fr.json";
import en from "../messages/en.json";
import ja from "../messages/ja.json";
import { NextIntlClientProvider } from "next-intl";

mock.module("@/components/T", () => ({
  useT:
    () =>
    (key: string, values: Record<string, string | number> = {}) => {
      const text = key
        .split(".")
        .reduce<unknown>(
          (value, part) =>
            value && typeof value === "object"
              ? (value as Record<string, unknown>)[part]
              : undefined,
          fr,
        );
      return typeof text === "string"
        ? text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""))
        : key;
    },
}));
mock.module("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) =>
    createElement("a", { href }, children),
}));

const { MangaVolumeGrid } = await import("../src/components/manga/MangaVolumeGrid");

function render(props: Parameters<typeof MangaVolumeGrid>[0], locale: "fr" | "en" | "ja" = "fr") {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{ fr, en, ja }[locale]} timeZone="UTC">
      <MangaVolumeGrid {...props} />
    </NextIntlClientProvider>,
  );
}

test("the color collection is omitted on empty data without inventing a catalogue", () => {
  const html = render({ dbVolumes: [], dbsVolumes: [], readableChapters: [] });
  const card = html.match(/<button[^>]*data-collection="color"[\s\S]*?<\/button>/)?.[0];
  expect(card).toBeUndefined();
});

test("the color Tome 1 card counts volumes rather than chapters", () => {
  const html = render({
    dbVolumes: [{ id: 82, series: "DB", volumeNumber: 1, title: "Volume", cover: null }],
    dbsVolumes: [],
    readableChapters: [],
    colorVolumeIds: [82],
    colorChapterCount: 15,
  });
  const card = html.match(/<button[^>]*data-collection="color"[\s\S]*?<\/button>/)?.[0];
  expect(card).toContain("1 tome");
  expect(card).not.toContain("15 tomes");
});

test("the shelf shows Tome 1 per edition and search/filter view caps at seventy covers per page", () => {
  const volumes = Array.from({ length: 42 }, (_, index) => ({
    id: index + 1,
    series: "DB",
    volumeNumber: index + 1,
    title: `Volume ${index + 1}`,
    cover: null,
  }));
  const shelfHtml = render({
    dbVolumes: volumes,
    // oxlint-disable-next-line oxc/no-map-spread -- immutable copy intended
    dbsVolumes: volumes.map((volume) => ({ ...volume, id: volume.id + 100, series: "DBS" })),
    readableChapters: [],
  });
  expect(shelfHtml).toContain("data-manga-shelf");
  expect(shelfHtml).toContain('data-collection="DB"');
  expect(shelfHtml).toContain('data-collection="DBS"');

  const searchHtml = render({
    initialSearch: "q=Volume",
    dbVolumes: volumes,
    // oxlint-disable-next-line oxc/no-map-spread -- immutable copy intended
    dbsVolumes: volumes.map((volume) => ({ ...volume, id: volume.id + 100, series: "DBS" })),
    readableChapters: [],
  });
  expect((searchHtml.match(/href="\/wiki\/manga\/volume\//g) ?? []).length).toBe(70);
  expect(searchHtml).toContain("84");
  expect(searchHtml).toContain("Page 1 sur 2");
});

test("the compact catalogue controls use the active French, English and Japanese locale", () => {
  for (const locale of ["fr", "en", "ja"] as const) {
    const html = render({ dbVolumes: [], dbsVolumes: [], readableChapters: [] }, locale);
    expect(html).toContain(
      {
        fr: "Rechercher un titre ou un numéro",
        en: "Search by title or number",
        ja: "タイトルや番号で検索",
      }[locale],
    );
  }
});

test("every populated edition shows a Tome 1 card grouped in order without a button wall", () => {
  const volume = (id: number, series: string) => ({
    id,
    series,
    volumeNumber: 1,
    title: null,
    cover: null,
  });
  const html = render({
    dbVolumes: [volume(1, "DB")],
    dbsVolumes: [volume(2, "DBS")],
    kanzenbanVolumes: [volume(3, "DBKZ")],
    dbjpVolumes: [volume(4, "DBJP")],
    araleVolumes: [volume(5, "ARALE")],
    otherVolumes: [volume(6, "DB_LIGHT_NOVELS")],
    readableChapters: [],
  });
  for (const series of ["DB", "DBS", "DBKZ", "DBJP", "ARALE", "DB_LIGHT_NOVELS"]) {
    const card = html.match(
      new RegExp(`<button[^>]*data-collection="${series}"[\\s\\S]*?<\\/button>`),
    )?.[0];
    expect(card).toBeDefined();
    expect(card).toContain("aria-pressed=");
  }
  expect(html).not.toContain('data-collection="all"');
  expect(html.indexOf('data-collection="DB"')).toBeLessThan(html.indexOf('data-collection="DBS"'));
});

test("the server-rendered SOSH deep link opens its modal and respects its page", () => {
  const html = render({
    initialSearch: "collection=SOSH&page=2",
    dbVolumes: [{ id: 1, series: "DB", volumeNumber: 1, title: null, cover: null }],
    dbsVolumes: [],
    soshuhenVolumes: Array.from({ length: 75 }, (_, index) => ({
      id: 701 + index,
      series: "SOSH",
      volumeNumber: index + 1,
      title: `Legend ${index + 1}`,
      cover: null,
    })),
    readableChapters: [],
  });
  expect(html).toContain('data-collection="SOSH" aria-pressed="true"');
  expect(html).toContain('data-collection-modal="SOSH"');
  expect(html).toContain("Page 2 sur 2");
  expect(html).toContain('href="/wiki/manga/volume/771"');
  expect(html).toContain('href="/wiki/manga/volume/775"');
  expect(html).not.toContain('href="/wiki/manga/volume/701"');
  expect(html).not.toContain('href="/wiki/manga/volume/1"');
});
