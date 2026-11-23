// SPDX-License-Identifier: Apache-2.0
import "../dom-preload";
import { afterEach, expect, mock, test } from "bun:test";
import type { Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import fr from "../../messages/fr.json";
import type { TvEpisodeItem } from "../../src/components/tv/TvWatchView";

const pushedUrls: string[] = [];
mock.module("next/navigation", () => ({
  useRouter: () => ({
    push: (href: string) => pushedUrls.push(href),
    replace: () => {},
    prefetch: () => {},
    refresh: () => {},
  }),
}));

mock.module("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string | { pathname?: string };
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={typeof href === "string" ? href : (href?.pathname ?? "")} {...rest}>
      {children}
    </a>
  ),
}));

const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { TvWatchView, filterTvEpisodes } = await import("../../src/components/tv/TvWatchView");

let root: Root | undefined;
let container: HTMLDivElement | undefined;
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
const previousEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;

afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  pushedUrls.length = 0;
  window.localStorage.clear();
  environment.IS_REACT_ACT_ENVIRONMENT = previousEnvironment;
});

function makeEpisodes(count: number): TvEpisodeItem[] {
  const titles = [
    "Le secret des Dragon Balls",
    "La quête de l’empereur",
    "Le nuage supersonique",
    "Oolong le ravisseur",
    "Yamcha l’enfant terrible",
    "L’éveil de Freezer",
    "La colère de Végéta",
  ];
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    number: idx + 1,
    title: titles[idx % titles.length]!,
    thumbnail: `/images/ep-${idx + 1}.webp`,
    duration: "23:40",
    href: `/tv?ep=${idx + 1}`,
    active: idx === 0,
  }));
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

test("filterTvEpisodes matches episode numbers, prefixes, and accented titles", () => {
  const episodes = makeEpisodes(7);
  expect(filterTvEpisodes(episodes, "")).toHaveLength(7);
  expect(filterTvEpisodes(episodes, "6").map((e) => e.number)).toEqual([6]);
  expect(filterTvEpisodes(episodes, "#4").map((e) => e.number)).toEqual([4]);
  expect(filterTvEpisodes(episodes, "épisode 5").map((e) => e.number)).toEqual([5]);
  expect(filterTvEpisodes(episodes, "vegeta").map((e) => e.number)).toEqual([7]);
  expect(filterTvEpisodes(episodes, "eveil").map((e) => e.number)).toEqual([6]);
  expect(filterTvEpisodes(episodes, "introuvable")).toEqual([]);
});

test("TvWatchView omits the playlist filter when 5 or fewer episodes exist", async () => {
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);

  await act(async () =>
    root!.render(
      <NextIntlClientProvider locale="fr" messages={fr} timeZone="UTC">
        <TvWatchView
          seriesTitle="Dragon Ball"
          episodeNumber={1}
          episodeTitle="Le secret des Dragon Balls"
          sources={[]}
          episodesList={makeEpisodes(5)}
          canonicalUrl="https://dragonballfr.com/tv?ep=1"
        />
      </NextIntlClientProvider>,
    ),
  );

  expect(container.querySelector('input[type="search"]')).toBeNull();
});

test("TvWatchView filters episodes by number or title while preserving autoplay state", async () => {
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);

  await act(async () =>
    root!.render(
      <NextIntlClientProvider locale="fr" messages={fr} timeZone="UTC">
        <TvWatchView
          seriesTitle="Dragon Ball"
          episodeNumber={1}
          episodeTitle="Le secret des Dragon Balls"
          sources={[]}
          episodesList={makeEpisodes(7)}
          canonicalUrl="https://dragonballfr.com/tv?ep=1"
        />
      </NextIntlClientProvider>,
    ),
  );

  const filterInput = container.querySelector<HTMLInputElement>('input[type="search"]');
  expect(filterInput).not.toBeNull();
  expect(filterInput!.getAttribute("aria-label")).toBe("Filtrer les épisodes par numéro ou titre");

  // Toggle autoplay off before filtering to verify state persists across filter changes.
  const autoplaySwitch = container.querySelector<HTMLButtonElement>('button[role="switch"]')!;
  expect(autoplaySwitch.getAttribute("aria-checked")).toBe("true");
  await act(async () => autoplaySwitch.click());
  expect(autoplaySwitch.getAttribute("aria-checked")).toBe("false");

  // Filter by unaccented title fragment.
  await act(async () => setInputValue(filterInput!, "vegeta"));
  const matchedLinks = container.querySelectorAll('aside a[href^="/tv?ep="]');
  expect(matchedLinks).toHaveLength(1);
  expect(matchedLinks[0]!.getAttribute("href")).toBe("/tv?ep=7");
  expect(container.textContent).toContain("1 / 7");
  expect(autoplaySwitch.getAttribute("aria-checked")).toBe("false");

  // Filter to zero matches and reset via the empty-state action button.
  await act(async () => setInputValue(filterInput!, "inexistant"));
  expect(container.querySelectorAll('aside a[href^="/tv?ep="]')).toHaveLength(0);
  expect(container.textContent).toContain("Aucun épisode ne correspond à « inexistant ».");

  const resetBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("aside button")).find(
    (btn) => btn.textContent === "Réinitialiser le filtre",
  )!;
  await act(async () => resetBtn.click());
  expect(container.querySelectorAll('aside a[href^="/tv?ep="]')).toHaveLength(7);
  expect(autoplaySwitch.getAttribute("aria-checked")).toBe("false");
});
