"use client";
/* oxlint-disable jsx-a11y/media-has-caption -- ambient muted video preview of the episode; full subtitled player opens on click */

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CSSProperties, PointerEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Shuffle,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useT } from "@/components/T";
import { tvCanonicalUrl } from "@/lib/tv";
import {
  SLIDE_DURATION_MS,
  canAutoSwitch,
  durationMinutes,
  formatAirDate,
  formatMomentTimecode,
  pickRandomMomentSec,
  wrapIndex,
  type BeerusSlide,
} from "./beerus-slides";
import { HomeBeerusLogo } from "./HomeBeerusLogo";
import { useHomeMotion } from "./HomeMotion";
import { optimizedSrc, optimizedSrcSet } from "@/lib/images";
import styles from "./HomeHero.module.css";

const HERO_WIDTHS = [640, 828, 1080, 1200, 1920] as const;

const SWIPE_MIN_PX = 48;
/** Outlasts the incoming fade (CSS --hero-enter) so the outgoing image keeps zooming while it fades. */
const LEAVE_MS = 900;

/** Wall clock read after hydration and refreshed every minute (`undefined` on the server). */
let clockNow: number | undefined;
const subscribeClock = (onChange: () => void) => {
  clockNow = Date.now();
  onChange();
  const tick = setInterval(() => {
    clockNow = Date.now();
    onChange();
  }, 60_000);
  return () => {
    clearInterval(tick);
    clockNow = undefined;
  };
};
const clockSnapshot = () => clockNow;
const serverClock = () => undefined;

/**
 * Full-frame carousel of the latest aired DB Beerus episodes. Every slide is a real
 * episode; the progress bar is the CSS animation that actually times the slide.
 */
export function HomeBeerusCarousel({ slides }: { slides: readonly BeerusSlide[] }) {
  const count = slides.length;
  const root = useRef<HTMLElement>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const t = useT();
  const locale = useLocale();
  const tMedia = useTranslations("homeMediaUi");
  const motion = useHomeMotion();
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const now = useSyncExternalStore(subscribeClock, clockSnapshot, serverClock);
  const [announcement, setAnnouncement] = useState("");
  const [momentSecs, setMomentSecs] = useState<Record<number, number>>({});
  const [readyVideos, setReadyVideos] = useState<Record<number, boolean>>({});
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seekedSlides = useRef<Record<number, number>>({});

  const seekSlideToRandomMoment = useCallback(
    (position: number, forceNew: boolean) => {
      const slide = slides[position];
      const video = videoRefs.current[position];
      if (!slide || !video || !slide.videoUrl) return;
      const duration =
        Number.isFinite(video.duration) && video.duration >= 30
          ? video.duration
          : (slide.durationSec ?? 0);
      if (duration < 30) return;
      const previous = seekedSlides.current[slide.id];
      if (!forceNew && previous !== undefined) return;
      const nextSec = pickRandomMomentSec(duration, Math.random, previous);
      if (nextSec === null) return;
      seekedSlides.current[slide.id] = nextSec;
      try {
        video.currentTime = nextSec;
      } catch {
        // Seek not yet ready; will retry on loadedmetadata.
      }
      setMomentSecs((prev) =>
        prev[slide.id] === nextSec ? prev : { ...prev, [slide.id]: nextSec },
      );
    },
    [slides],
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduced(query.matches);
      setPageVisible(!document.hidden);
    };
    sync();
    query.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting));
    if (root.current) observer.observe(root.current);
    return () => {
      clearTimeout(leaveTimer.current);
      query.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      observer.disconnect();
    };
  }, []);

  const auto = canAutoSwitch(count) && motion && !reduced;
  const running = auto && inView && pageVisible && !paused && !hovered && !keyboardFocus;
  const videoPlaying = motion && !reduced && inView && pageVisible && !paused;

  useEffect(() => {
    for (let position = 0; position < slides.length; position += 1) {
      const video = videoRefs.current[position];
      if (!video) continue;
      video.muted = muted;
      if (position === index && videoPlaying) {
        if (video.readyState >= 1) {
          seekSlideToRandomMoment(position, false);
        }
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    }
  }, [index, muted, seekSlideToRandomMoment, slides.length, videoPlaying]);

  /** The final state is set here, never read back from an animation or transition event. */
  const goTo = useCallback(
    (target: number, manual: boolean) => {
      const next = wrapIndex(target, count);
      if (next !== index) {
        setLeaving(index);
        setIndex(next);
        clearTimeout(leaveTimer.current);
        leaveTimer.current = setTimeout(() => setLeaving(null), LEAVE_MS);
        const nextVideo = videoRefs.current[next];
        if (nextVideo && nextVideo.readyState >= 1) {
          seekSlideToRandomMoment(next, true);
        } else {
          const nextSlide = slides[next];
          if (nextSlide) delete seekedSlides.current[nextSlide.id];
        }
      }
      const slide = slides[next];
      setAnnouncement(
        manual && slide
          ? `${t("accueil.hero.carousel.slideOf", { current: next + 1, total: count })}. ${slide.title}`
          : "",
      );
    },
    [count, index, seekSlideToRandomMoment, slides, t],
  );

  const shuffleActiveMoment = useCallback(() => {
    seekSlideToRandomMoment(index, true);
    const video = videoRefs.current[index];
    if (video && videoPlaying) {
      void video.play().catch(() => {});
    }
  }, [index, seekSlideToRandomMoment, videoPlaying]);

  const step = (delta: number) => goTo(index + delta, true);

  // Arrow keys pressed on any control of the carousel bubble up to its section.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  });
  // Keyboard focus inside the carousel pauses it (WCAG 2.2.2).
  const onFocusIn = useEffectEvent((event: FocusEvent) => {
    if (event.target instanceof Element && event.target.matches(":focus-visible"))
      setKeyboardFocus(true);
  });
  const onFocusOut = useEffectEvent((event: FocusEvent) => {
    if (!root.current?.contains(event.relatedTarget as Node | null)) setKeyboardFocus(false);
  });
  // The section delegates the events of its controls, like the observer above.
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const keydown = (event: KeyboardEvent) => onKeyDown(event);
    const focusin = (event: FocusEvent) => onFocusIn(event);
    const focusout = (event: FocusEvent) => onFocusOut(event);
    section.addEventListener("keydown", keydown);
    section.addEventListener("focusin", focusin);
    section.addEventListener("focusout", focusout);
    return () => {
      section.removeEventListener("keydown", keydown);
      section.removeEventListener("focusin", focusin);
      section.removeEventListener("focusout", focusout);
    };
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    swiped.current = false;
    if (event.pointerType === "mouse") return;
    swipe.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swiped.current = true;
      step(dx < 0 ? 1 : -1);
    }
  };

  const labels = useMemo(
    () =>
      slides.map((slide) =>
        t("accueil.hero.carousel.goTo", { number: slide.number ?? "", title: slide.title }),
      ),
    [slides, t],
  );

  if (count === 0) return null;

  return (
    <section
      ref={root}
      className={styles.carousel}
      aria-roledescription={t("accueil.hero.carousel.roleDescription")}
      aria-label={t("accueil.hero.carousel.label")}
      data-running={running}
      data-auto={auto}
      style={{ "--slide-ms": `${SLIDE_DURATION_MS}ms` } as CSSProperties}
      onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setHovered(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipe.current = null)}
      onClickCapture={(event) => {
        if (swiped.current) {
          event.preventDefault();
          event.stopPropagation();
          swiped.current = false;
        }
      }}
    >
      <div className={styles.mediaStack} aria-hidden="true">
        {slides.map((slide, position) => {
          const active = position === index;
          const near = active || position === wrapIndex(index + 1, count);
          const poster = slide.image ? optimizedSrc(slide.image, 1920) : undefined;
          return (
            <div
              key={slide.id}
              className={styles.media}
              data-active={active}
              data-leaving={position === leaving}
            >
              {slide.image && (
                <img
                  src={poster}
                  srcSet={optimizedSrcSet(slide.image, HERO_WIDTHS) || undefined}
                  sizes="100vw"
                  alt=""
                  width={1440}
                  height={810}
                  loading={position === 0 || near ? "eager" : "lazy"}
                  fetchPriority={position === 0 ? "high" : "low"}
                  decoding={position === 0 ? "sync" : "async"}
                  className={styles.mediaImage}
                />
              )}
              {slide.videoUrl && (
                <video
                  ref={(el) => {
                    videoRefs.current[position] = el;
                  }}
                  src={near ? slide.videoUrl : undefined}
                  poster={poster}
                  autoPlay={active && !reduced}
                  muted={muted}
                  loop
                  playsInline
                  preload={active ? "auto" : near ? "metadata" : "none"}
                  onLoadedMetadata={() => seekSlideToRandomMoment(position, false)}
                  onPlaying={() =>
                    setReadyVideos((prev) =>
                      prev[slide.id] ? prev : { ...prev, [slide.id]: true },
                    )
                  }
                  onCanPlay={() =>
                    setReadyVideos((prev) =>
                      prev[slide.id] ? prev : { ...prev, [slide.id]: true },
                    )
                  }
                  style={{
                    opacity: readyVideos[slide.id] ? 1 : 0,
                    transition: "opacity 280ms ease-out",
                  }}
                  className={styles.mediaVideo}
                  data-hero-video={slide.id}
                />
              )}
            </div>
          );
        })}
        <div className={styles.veil} />
      </div>

      <div className={styles.carouselBody}>
        <h2 className="sr-only">{t("dbsBeerus.title")}</h2>
        <HomeBeerusLogo />

        <div className={styles.slides} aria-live={running ? "off" : "polite"} aria-atomic="false">
          {slides.map((slide, position) => {
            const active = position === index;
            return (
              <fieldset
                key={slide.id}
                className={styles.slide}
                aria-roledescription={t("accueil.hero.carousel.slideRoleDescription")}
                aria-label={t("accueil.hero.carousel.slideOf", {
                  current: position + 1,
                  total: count,
                })}
                data-active={active}
                inert={!active}
              >
                <p className={styles.meta}>
                  <span className={styles.episodeBadge}>
                    {t("accueil.hero.episodeNumber", { number: slide.number ?? "" })}
                  </span>
                  {slide.airDate && (
                    <time dateTime={new Date(slide.airDate * 1000).toISOString()}>
                      {t("accueil.hero.carousel.aired", {
                        date: formatAirDate(slide.airDate, locale, now),
                      })}
                    </time>
                  )}
                  {slide.durationSec && (
                    <span>
                      {t("accueil.hero.carousel.duration", {
                        minutes: durationMinutes(slide.durationSec),
                      })}
                    </span>
                  )}
                  {momentSecs[slide.id] !== undefined && (
                    <span className={styles.momentBadge}>
                      {t("accueil.hero.carousel.clipAt", {
                        time: formatMomentTimecode(momentSecs[slide.id]!),
                      })}
                    </span>
                  )}
                </p>
                <p className={styles.episodeTitle}>{slide.title}</p>
                {slide.synopsis && <p className={styles.episodeSynopsis}>{slide.synopsis}</p>}
                <div className={styles.actions}>
                  <a href={tvCanonicalUrl(`/watch/${slide.id}`)} className={styles.primary}>
                    <Play size={19} fill="currentColor" aria-hidden="true" />
                    {t("accueil.hero.watchEpisode", { number: slide.number ?? "" })}
                  </a>
                  <a
                    href={tvCanonicalUrl("/series/dragon-ball-super-beerus")}
                    className={styles.secondary}
                  >
                    <ArrowRight size={19} aria-hidden="true" />
                    {t("dbsBeerus.heroAll")}
                  </a>
                </div>
              </fieldset>
            );
          })}
        </div>

        {count > 1 && (
          <div className={styles.controlBar}>
            <fieldset className={styles.segments} aria-label={t("accueil.hero.carousel.segments")}>
              {slides.map((slide, position) => {
                const state = position === index ? "active" : position < index ? "done" : "todo";
                return (
                  <button
                    key={slide.id}
                    type="button"
                    className={styles.segment}
                    aria-label={labels[position]}
                    aria-current={position === index ? "true" : undefined}
                    onClick={() => goTo(position, true)}
                  >
                    <span className={styles.segmentThumb}>
                      {slide.image && (
                        <img
                          src={optimizedSrc(slide.image, 384)}
                          alt=""
                          width={128}
                          height={72}
                          loading="lazy"
                          className={styles.segmentThumbImg}
                        />
                      )}
                      <span className={styles.segmentThumbLabel}>
                        {t("accueil.hero.episodeNumber", { number: slide.number ?? "" })}
                      </span>
                    </span>
                    <span className={styles.track} aria-hidden="true">
                      <span
                        className={styles.fill}
                        data-state={state}
                        onAnimationEnd={(event) => {
                          if (
                            state === "active" &&
                            event.target === event.currentTarget &&
                            event.animationName.includes("heroProgress")
                          ) {
                            goTo(index + 1, false);
                          }
                        }}
                      />
                    </span>
                  </button>
                );
              })}
            </fieldset>
            <div className={styles.controls}>
              <button
                type="button"
                className={styles.control}
                aria-label={t("accueil.hero.carousel.previous")}
                onClick={() => step(-1)}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              {auto && (
                <button
                  type="button"
                  className={styles.control}
                  aria-pressed={paused}
                  aria-label={t(
                    paused ? "accueil.hero.carousel.play" : "accueil.hero.carousel.pause",
                  )}
                  onClick={() => {
                    setPaused((value) => !value);
                    setKeyboardFocus(false);
                  }}
                >
                  {paused ? (
                    <Play size={18} aria-hidden="true" />
                  ) : (
                    <Pause size={18} aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                className={styles.control}
                aria-label={t("accueil.hero.carousel.next")}
                onClick={() => step(1)}
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
              {slides[index]?.videoUrl && (
                <button
                  type="button"
                  className={styles.control}
                  aria-label={t("accueil.hero.carousel.randomMoment")}
                  title={t("accueil.hero.carousel.randomMoment")}
                  onClick={shuffleActiveMoment}
                >
                  <Shuffle size={18} aria-hidden="true" />
                </button>
              )}
              {slides.some((slide) => Boolean(slide.videoUrl)) && (
                <button
                  type="button"
                  className={styles.control}
                  aria-pressed={!muted}
                  aria-label={tMedia(muted ? "play" : "stop")}
                  onClick={() => setMuted((value) => !value)}
                >
                  {muted ? (
                    <VolumeX size={19} aria-hidden="true" />
                  ) : (
                    <Volume2 size={19} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        )}
        <output aria-live="polite" className="sr-only">
          {announcement}
        </output>
      </div>
    </section>
  );
}
