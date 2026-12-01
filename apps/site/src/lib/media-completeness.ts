// SPDX-License-Identifier: Apache-2.0
/**
 * Critical media completeness contract for Shenron:
 * An episode, movie, or manga volume without real, complete content is a critical error.
 */

const PLACEHOLDER_RE =
  /\b(?:todo|tbd|lorem ipsum|placeholder|coming soon|à venir|aucun contenu)\b/i;

export interface MediaCompletenessIssue {
  kind: "episode" | "movie" | "manga_volume";
  id: string | number;
  field: string;
  reason: string;
}

function isRealText(value: string | null | undefined, minLength = 2): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length >= minLength && !PLACEHOLDER_RE.test(trimmed);
}

function isValidMediaRef(value: string | null | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./")
  );
}

export interface EpisodeCompletenessInput {
  id: number | string;
  title?: string | null;
  synopsis?: string | null;
  video_url?: string | null;
  stream_url?: string | null;
  players?: readonly unknown[] | null;
}

export function validateEpisodeCompleteness(
  ep: EpisodeCompletenessInput,
): MediaCompletenessIssue[] {
  const issues: MediaCompletenessIssue[] = [];
  if (!isRealText(ep.title)) {
    issues.push({ kind: "episode", id: ep.id, field: "title", reason: "missing_or_placeholder" });
  }
  if (!isRealText(ep.synopsis, 10)) {
    issues.push({
      kind: "episode",
      id: ep.id,
      field: "synopsis",
      reason: "missing_or_placeholder",
    });
  }
  const hasPlayback =
    isValidMediaRef(ep.video_url) ||
    isValidMediaRef(ep.stream_url) ||
    (Array.isArray(ep.players) && ep.players.length > 0);
  if (!hasPlayback) {
    issues.push({ kind: "episode", id: ep.id, field: "playback", reason: "no_playable_source" });
  }
  return issues;
}

export interface MovieCompletenessInput {
  id: number | string;
  slug?: string | null;
  title?: string | null;
  synopsis?: string | null;
  poster?: string | null;
  video_url?: string | null;
  stream_url?: string | null;
  players?: readonly unknown[] | null;
}

export function validateMovieCompleteness(movie: MovieCompletenessInput): MediaCompletenessIssue[] {
  const issues: MediaCompletenessIssue[] = [];
  if (!isRealText(movie.slug)) {
    issues.push({ kind: "movie", id: movie.id, field: "slug", reason: "missing_or_placeholder" });
  }
  if (!isRealText(movie.title)) {
    issues.push({ kind: "movie", id: movie.id, field: "title", reason: "missing_or_placeholder" });
  }
  if (!isRealText(movie.synopsis, 10)) {
    issues.push({
      kind: "movie",
      id: movie.id,
      field: "synopsis",
      reason: "missing_or_placeholder",
    });
  }
  if (!isValidMediaRef(movie.poster)) {
    issues.push({ kind: "movie", id: movie.id, field: "poster", reason: "missing_poster" });
  }
  const hasPlayback =
    isValidMediaRef(movie.video_url) ||
    isValidMediaRef(movie.stream_url) ||
    (Array.isArray(movie.players) && movie.players.length > 0);
  if (!hasPlayback) {
    issues.push({ kind: "movie", id: movie.id, field: "playback", reason: "no_playable_source" });
  }
  return issues;
}

export interface MangaVolumeCompletenessInput {
  id: number | string;
  slug?: string | null;
  title?: string | null;
  cover?: string | null;
  pageCount?: number | null;
  pages?: readonly unknown[] | null;
}

export function validateMangaVolumeCompleteness(
  volume: MangaVolumeCompletenessInput,
): MediaCompletenessIssue[] {
  const issues: MediaCompletenessIssue[] = [];
  if (!isRealText(volume.slug)) {
    issues.push({
      kind: "manga_volume",
      id: volume.id,
      field: "slug",
      reason: "missing_or_placeholder",
    });
  }
  if (!isRealText(volume.title)) {
    issues.push({
      kind: "manga_volume",
      id: volume.id,
      field: "title",
      reason: "missing_or_placeholder",
    });
  }
  if (!isValidMediaRef(volume.cover)) {
    issues.push({ kind: "manga_volume", id: volume.id, field: "cover", reason: "missing_cover" });
  }
  const pagesCount =
    typeof volume.pageCount === "number"
      ? volume.pageCount
      : Array.isArray(volume.pages)
        ? volume.pages.length
        : 0;
  if (pagesCount <= 0) {
    issues.push({
      kind: "manga_volume",
      id: volume.id,
      field: "pages",
      reason: "no_readable_pages",
    });
  }
  return issues;
}
