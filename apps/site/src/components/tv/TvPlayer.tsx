"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Camera,
  Clapperboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  extractSourcePreference,
  pickPreferredSourceIndex,
  type PreferredTvSource,
} from "@/lib/tv-sources";
import { useVideoSource } from "@/components/episodes/use-video-source";
import {
  isHlsSource,
  readResume,
  videoResumeKey,
  videoResumePosition,
  writeResume,
} from "@/lib/video-controls";
import { useVideoUIText } from "@/lib/video-ui-text";

export interface VideoSourceOption {
  id: string;
  name: string;
  type: "direct" | "iframe" | "crunchyroll";
  url: string;
  quality?: string;
}

export interface SubtitleTrack {
  label: string;
  srcLang: string;
  src: string;
  default?: boolean;
}

const DEFAULT_SUBTITLES: SubtitleTrack[] = [];

interface PlayerKeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
}

interface KeyTarget {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}

const TEXT_ENTRY_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const ACTIVATION_TAGS = new Set(["BUTTON", "A", "SUMMARY"]);
const DIRECT_STALL_FAILOVER_MS = 8_000;
const EMBED_LOAD_FAILOVER_MS = 10_000;
const FAILOVER_TOAST_DURATION_MS = 3_500;
/** Single-key player shortcuts (YouTube layout); the labels show them in parentheses. */
const PLAYER_KEYS = {
  play: "k",
  backward: "j",
  forward: "l",
  mute: "m",
  fullscreen: "f",
  theater: "t",
  captions: "c",
} as const;

/** Returns the next untried source index in circular order, or -1 if every source has failed. */
export function findNextHealthySourceIndex(
  total: number,
  currentIndex: number,
  failedIndices: ReadonlySet<number>,
): number {
  if (total <= 1) return -1;
  for (let offset = 1; offset < total; offset++) {
    const candidate = (currentIndex + offset) % total;
    if (!failedIndices.has(candidate)) return candidate;
  }
  return -1;
}

/** True when the key event is a player shortcut and the player may consume it. */
export function isPlayerShortcut(event: PlayerKeyEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const target = event.target as KeyTarget | null;
  const tag = target?.tagName?.toUpperCase() ?? "";
  if (TEXT_ENTRY_TAGS.has(tag) || target?.isContentEditable) return false;
  const activation = event.key === " " || event.key === "Enter";
  if (activation) {
    const role = target?.getAttribute?.("role");
    if (ACTIVATION_TAGS.has(tag) || role === "slider") return false;
  }
  return true;
}

export interface TvPlayerProps {
  title: string;
  seriesTitle: string;
  episodeNumber: number | string;
  sources: VideoSourceOption[];
  poster?: string;
  nextEpisodeHref?: string;
  prevEpisodeHref?: string;
  subtitles?: SubtitleTrack[];
  isTheater?: boolean;
  onToggleTheater?: (theater: boolean) => void;
  onEnded?: () => void;
}

export function TvPlayer({
  title,
  seriesTitle,
  episodeNumber,
  sources,
  poster,
  nextEpisodeHref,
  prevEpisodeHref,
  subtitles = DEFAULT_SUBTITLES,
  isTheater: externalIsTheater,
  onToggleTheater,
  onEnded,
}: TvPlayerProps) {
  const t = useTranslations("mediaPlayback");
  const tPlayer = useTranslations("tv.player");
  const tKit = useTranslations("kit");
  const withKey = (label: string, key: string) => tKit("withShortcut", { label, key });
  const ui = useVideoUIText();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);

  const [activeSourceIndex, setActiveSourceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [internalIsTheater, setInternalIsTheater] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [ambientMode, setAmbientMode] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [activeSubtitleLang, setActiveSubtitleLang] = useState<string | null>(
    () => subtitles.find((sub) => sub.default)?.srcLang ?? null,
  );
  const [showSubtitleMenu, setShowSubtitleMenu] = useState(false);
  const subtitleMenuRef = useRef<HTMLDivElement | null>(null);

  // Scrubber hover preview state
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number>(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Center action feedback indicator
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const feedbackTimeoutRef = useRef<Timer | null>(null);

  const controlsTimeoutRef = useRef<Timer | null>(null);
  const focusWithinRef = useRef(false);
  const failedSourcesRef = useRef<Set<number>>(new Set());
  const [failedIndices, setFailedIndices] = useState<Set<number>>(() => new Set());
  const [failoverToast, setFailoverToast] = useState<string | null>(null);
  const failoverToastTimeoutRef = useRef<Timer | null>(null);
  const stallTimeoutRef = useRef<Timer | null>(null);
  const iframeTimeoutRef = useRef<Timer | null>(null);
  const currentSource = sources[activeSourceIndex] ?? sources[0];
  const directUrl = currentSource?.type === "direct" ? currentSource.url : "";
  const isCorsSafeDirectUrl =
    directUrl.startsWith("/") ||
    /^https:\/\/([a-z0-9-]+\.)?dragonballfr\.com(\/|$)/i.test(directUrl);
  const { status, retry } = useVideoSource(videoRef, directUrl);
  const resumeKey = videoResumeKey(directUrl);
  const lastSaved = useRef(0);

  const isTheater = externalIsTheater !== undefined ? externalIsTheater : internalIsTheater;

  const triggerFeedback = useCallback((text: string) => {
    setActionFeedback(text);
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = setTimeout(() => {
      setActionFeedback(null);
    }, 1200);
  }, []);

  const showFailoverToast = useCallback((text: string) => {
    setFailoverToast(text);
    if (failoverToastTimeoutRef.current) clearTimeout(failoverToastTimeoutRef.current);
    failoverToastTimeoutRef.current = setTimeout(() => {
      setFailoverToast(null);
    }, FAILOVER_TOAST_DURATION_MS);
  }, []);

  const clearStallTimer = useCallback(() => {
    if (stallTimeoutRef.current) {
      clearTimeout(stallTimeoutRef.current);
      stallTimeoutRef.current = null;
    }
  }, []);

  const clearIframeTimer = useCallback(() => {
    if (iframeTimeoutRef.current) {
      clearTimeout(iframeTimeoutRef.current);
      iframeTimeoutRef.current = null;
    }
  }, []);

  const advanceToNextHealthySource = useCallback(
    (failedIdx: number) => {
      if (sources.length <= 1) return false;
      failedSourcesRef.current.add(failedIdx);
      setFailedIndices(new Set(failedSourcesRef.current));
      const nextIdx = findNextHealthySourceIndex(
        sources.length,
        failedIdx,
        failedSourcesRef.current,
      );
      if (nextIdx < 0) return false;
      const nextSource = sources[nextIdx];
      if (!nextSource) return false;
      clearStallTimer();
      clearIframeTimer();
      setWaiting(false);
      showFailoverToast(tPlayer("failover", { name: nextSource.name }));
      setActiveSourceIndex(nextIdx);
      return true;
    },
    [sources, clearStallTimer, clearIframeTimer, showFailoverToast, tPlayer],
  );

  const armStallFailover = useCallback(() => {
    if (sources.length <= 1 || currentSource?.type !== "direct") return;
    if (stallTimeoutRef.current) return;
    stallTimeoutRef.current = setTimeout(() => {
      stallTimeoutRef.current = null;
      advanceToNextHealthySource(activeSourceIndex);
    }, DIRECT_STALL_FAILOVER_MS);
  }, [sources.length, currentSource?.type, activeSourceIndex, advanceToNextHealthySource]);

  useEffect(() => {
    failedSourcesRef.current = new Set();
    setFailedIndices(new Set());
    clearStallTimer();
    clearIframeTimer();
    let preferredIdx = 0;
    try {
      const raw = window.localStorage.getItem("shenron:tv:preferred-source");
      if (raw) {
        const parsed = JSON.parse(raw) as PreferredTvSource;
        preferredIdx = pickPreferredSourceIndex(sources, parsed);
      }
    } catch {
      // Ignore storage errors
    }
    setActiveSourceIndex(preferredIdx);
  }, [sources, clearStallTimer, clearIframeTimer]);

  const handleSelectSource = useCallback(
    (idx: number) => {
      clearStallTimer();
      clearIframeTimer();
      if (failedSourcesRef.current.delete(idx)) {
        setFailedIndices(new Set(failedSourcesRef.current));
      }
      setActiveSourceIndex(idx);
      const src = sources[idx];
      if (!src) return;
      try {
        window.localStorage.setItem(
          "shenron:tv:preferred-source",
          JSON.stringify(extractSourcePreference(src)),
        );
      } catch {
        // Ignore storage errors
      }
    },
    [sources, clearStallTimer, clearIframeTimer],
  );

  useEffect(() => {
    if (status !== "failed" || currentSource?.type !== "direct") return;
    advanceToNextHealthySource(activeSourceIndex);
  }, [status, currentSource?.type, activeSourceIndex, advanceToNextHealthySource]);

  useEffect(() => {
    clearIframeTimer();
    if (!currentSource || currentSource.type === "direct" || sources.length <= 1) return;
    iframeTimeoutRef.current = setTimeout(() => {
      iframeTimeoutRef.current = null;
      advanceToNextHealthySource(activeSourceIndex);
    }, EMBED_LOAD_FAILOVER_MS);
    return clearIframeTimer;
  }, [
    currentSource,
    activeSourceIndex,
    sources.length,
    advanceToNextHealthySource,
    clearIframeTimer,
  ]);

  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (failoverToastTimeoutRef.current) clearTimeout(failoverToastTimeoutRef.current);
      clearStallTimer();
      clearIframeTimer();
    };
  }, [clearStallTimer, clearIframeTimer]);

  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying && !isScrubbing && !focusWithinRef.current) setShowControls(false);
    }, 2800);
  };

  const handleFocusCapture = (event: React.FocusEvent<HTMLDivElement>) => {
    let keyboardFocus = false;
    try {
      keyboardFocus = event.target.matches(":focus-visible");
    } catch {
      keyboardFocus = false;
    }
    if (!keyboardFocus) return;
    focusWithinRef.current = true;
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
  };

  const handleBlurCapture = (event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && containerRef.current?.contains(next)) return;
    focusWithinRef.current = false;
    handleMouseMove();
  };

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
      triggerFeedback(t("play"));
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
      triggerFeedback(t("pause"));
    }
  }, [triggerFeedback, t]);

  const seekRelative = useCallback(
    (delta: number) => {
      if (!videoRef.current) return;
      const target = Math.max(
        0,
        Math.min(videoRef.current.duration || 0, videoRef.current.currentTime + delta),
      );
      videoRef.current.currentTime = target;
      setCurrentTime(target);
      triggerFeedback(delta > 0 ? `+${delta}s` : `${delta}s`);
    },
    [triggerFeedback],
  );

  const seekToPercent = useCallback(
    (pct: number) => {
      if (!videoRef.current || !videoRef.current.duration) return;
      const target = videoRef.current.duration * pct;
      videoRef.current.currentTime = target;
      setCurrentTime(target);
      triggerFeedback(`${Math.round(pct * 100)}%`);
    },
    [triggerFeedback],
  );

  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
    triggerFeedback(videoRef.current.muted ? t("mute") : t("unmute"));
  }, [triggerFeedback, t]);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  const toggleTheater = useCallback(() => {
    const nextVal = !isTheater;
    if (onToggleTheater) {
      onToggleTheater(nextVal);
    } else {
      setInternalIsTheater(nextVal);
    }
  }, [isTheater, onToggleTheater]);

  const applySubtitleTrack = useCallback((lang: string | null) => {
    const video = videoRef.current;
    if (!video?.textTracks) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      const track = video.textTracks[i];
      track.mode = lang !== null && track.language === lang ? "showing" : "disabled";
    }
  }, []);

  const selectSubtitle = useCallback(
    (lang: string | null) => {
      setActiveSubtitleLang(lang);
      setShowSubtitleMenu(false);
      applySubtitleTrack(lang);
      const label = lang
        ? (subtitles.find((sub) => sub.srcLang === lang)?.label ?? lang.toUpperCase())
        : tPlayer("captionsOffFeedback");
      triggerFeedback(label);
    },
    [applySubtitleTrack, subtitles, triggerFeedback, tPlayer],
  );

  const toggleSubtitles = useCallback(() => {
    if (subtitles.length === 0) return;
    if (activeSubtitleLang !== null) {
      selectSubtitle(null);
    } else {
      const preferred = subtitles.find((sub) => sub.default) ?? subtitles[0];
      if (preferred) selectSubtitle(preferred.srcLang);
    }
  }, [activeSubtitleLang, selectSubtitle, subtitles]);

  useEffect(() => {
    const nextDefault = subtitles.find((sub) => sub.default)?.srcLang ?? null;
    setActiveSubtitleLang(nextDefault);
    setShowSubtitleMenu(false);
  }, [subtitles]);

  useEffect(() => {
    applySubtitleTrack(activeSubtitleLang);
  }, [activeSubtitleLang, applySubtitleTrack]);

  useEffect(() => {
    if (!showSubtitleMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (subtitleMenuRef.current && !subtitleMenuRef.current.contains(event.target as Node)) {
        setShowSubtitleMenu(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [showSubtitleMenu]);

  useEffect(() => {
    lastSaved.current = 0;
    setWaiting(false);
  }, [directUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!directUrl) return;
    const save = () => {
      if (!video) return;
      const resume = videoResumePosition(video.currentTime, video.duration);
      if (resume !== null) writeResume(resumeKey, resume);
    };
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [directUrl, resumeKey]);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      const stamp = Math.floor(video.currentTime);
      const safeTitle = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      a.href = url;
      a.download = `${safeTitle || "shenron-tv"}-${stamp}s.png`;
      a.click();
      triggerFeedback(tPlayer("frameCaptured", { seconds: stamp }));
    } catch {
      triggerFeedback(tPlayer("frameBlocked"));
    }
  }, [title, triggerFeedback, tPlayer]);

  const captureClip = useCallback(() => {
    const video = videoRef.current;
    if (
      isRecordingClip ||
      !video ||
      video.videoWidth === 0 ||
      video.videoHeight === 0 ||
      typeof MediaRecorder === "undefined"
    ) {
      return;
    }
    try {
      const targetWidth = Math.min(640, video.videoWidth);
      const targetHeight = Math.max(
        1,
        Math.round((video.videoHeight / video.videoWidth) * targetWidth),
      );
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx || typeof canvas.captureStream !== "function") return;

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const stream = canvas.captureStream(15);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_200_000 });
      const chunks: BlobPart[] = [];
      const stamp = Math.floor(video.currentTime);
      let rafId = 0;
      let stopped = false;

      const draw = () => {
        if (stopped) return;
        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        rafId = requestAnimationFrame(draw);
      };

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        stopped = true;
        cancelAnimationFrame(rafId);
        setIsRecordingClip(false);
        if (chunks.length === 0) return;
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const safeTitle = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        a.href = url;
        a.download = `${safeTitle || "shenron-tv"}-${stamp}s-clip.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        triggerFeedback(tPlayer("clipSaved", { seconds: stamp }));
      };

      setIsRecordingClip(true);
      triggerFeedback(tPlayer("clipRecording"));
      draw();
      recorder.start();
      setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 3000);
    } catch {
      setIsRecordingClip(false);
      triggerFeedback(tPlayer("clipBlocked"));
    }
  }, [isRecordingClip, title, triggerFeedback, tPlayer]);

  // YouTube standard keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPlayerShortcut(e)) return;

      const key = e.key.toLowerCase();
      if (key === " " || key === PLAYER_KEYS.play) {
        e.preventDefault();
        togglePlay();
      } else if (key === PLAYER_KEYS.backward) {
        e.preventDefault();
        seekRelative(-10);
      } else if (key === PLAYER_KEYS.forward) {
        e.preventDefault();
        seekRelative(10);
      } else if (key === "arrowleft") {
        e.preventDefault();
        seekRelative(-5);
      } else if (key === "arrowright") {
        e.preventDefault();
        seekRelative(5);
      } else if (key === PLAYER_KEYS.mute) {
        e.preventDefault();
        toggleMute();
      } else if (key === PLAYER_KEYS.fullscreen) {
        e.preventDefault();
        toggleFullscreen();
      } else if (key === PLAYER_KEYS.theater) {
        e.preventDefault();
        toggleTheater();
      } else if (key === PLAYER_KEYS.captions && subtitles.length > 0) {
        e.preventDefault();
        toggleSubtitles();
      } else if (key >= "0" && key <= "9") {
        e.preventDefault();
        seekToPercent(Number(key) / 10);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    togglePlay,
    seekRelative,
    seekToPercent,
    toggleMute,
    toggleFullscreen,
    toggleTheater,
    toggleSubtitles,
    subtitles.length,
  ]);

  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const updateBufferedProgress = () => {
    if (!videoRef.current) return;
    const b = videoRef.current.buffered;
    if (b.length > 0) {
      const cur = videoRef.current.currentTime;
      for (let i = 0; i < b.length; i++) {
        if (b.start(i) <= cur && cur <= b.end(i)) {
          setBufferedEnd(b.end(i));
          return;
        }
      }
      setBufferedEnd(b.end(b.length - 1));
    }
  };

  const handleTimelineMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubTrackRef.current || !duration) return;
    const rect = scrubTrackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverRatio(ratio);
    setHoverTime(ratio * duration);
  };

  const handleTimelineMouseLeave = () => {
    setHoverTime(null);
  };

  const currentPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  return (
    <div className="relative w-full flex flex-col gap-3">
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={`relative bg-black select-none overflow-hidden transition-all duration-300 motion-reduce:transition-none font-sans group ${
          isTheater
            ? "w-full max-h-[82vh] aspect-video rounded-none"
            : `w-full aspect-video rounded-xl ring-1 ${
                ambientMode && currentSource?.type === "direct" ? "ring-white/20" : "ring-white/10"
              }`
        }`}
      >
        {currentSource?.type === "direct" ? (
          // oxlint-disable-next-line jsx-a11y/media-has-caption -- tracks render only when a valid subtitle src exists
          <video
            ref={videoRef}
            src={isHlsSource(currentSource.url) ? undefined : currentSource.url}
            poster={poster}
            crossOrigin={subtitles.length > 0 && isCorsSafeDirectUrl ? "anonymous" : undefined}
            className="w-full h-full object-contain cursor-pointer"
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
            onTimeUpdate={(event) => {
              const video = event.currentTarget;
              clearStallTimer();
              setCurrentTime(video.currentTime || 0);
              updateBufferedProgress();
              if (Math.abs(video.currentTime - lastSaved.current) < 5) return;
              lastSaved.current = video.currentTime;
              const resume = videoResumePosition(video.currentTime, video.duration);
              if (resume !== null) writeResume(resumeKey, resume);
            }}
            onProgress={updateBufferedProgress}
            onWaiting={() => {
              setWaiting(true);
              armStallFailover();
            }}
            onStalled={() => {
              setWaiting(true);
              armStallFailover();
            }}
            onError={() => {
              advanceToNextHealthySource(activeSourceIndex);
            }}
            onPlaying={() => {
              clearStallTimer();
              setWaiting(false);
            }}
            onCanPlay={() => {
              clearStallTimer();
              setWaiting(false);
            }}
            onSeeked={() => setWaiting(false)}
            onLoadedMetadata={() => {
              const video = videoRef.current;
              setDuration(video?.duration || 0);
              if (!video) return;
              const resume = videoResumePosition(readResume(resumeKey), video.duration);
              if (resume !== null && video.currentTime < 1) {
                video.currentTime = resume;
                lastSaved.current = resume;
              }
              applySubtitleTrack(activeSubtitleLang);
            }}
            onEnded={() => {
              setIsPlaying(false);
              writeResume(resumeKey, null);
              lastSaved.current = 0;
              if (onEnded) onEnded();
            }}
            playsInline
          >
            {isCorsSafeDirectUrl &&
              subtitles
                .filter((sub) => sub.src)
                .map((sub) => (
                  <track
                    key={sub.srcLang}
                    kind="subtitles"
                    label={sub.label}
                    srcLang={sub.srcLang}
                    src={sub.src}
                    default={sub.default}
                  />
                ))}
          </video>
        ) : currentSource ? (
          <iframe
            key={currentSource.id}
            src={currentSource.url}
            title={title}
            className="absolute inset-0 h-full w-full border-0"
            referrerPolicy="origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            onLoad={clearIframeTimer}
            onError={() => advanceToNextHealthySource(activeSourceIndex)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-zinc-300">
            {ui("unavailableHeading")}
          </div>
        )}

        {/* Playback state: buffering, loading, recovery, failure */}
        {currentSource?.type === "direct" && (
          <>
            {status === "failed" && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                <button
                  type="button"
                  onClick={retry}
                  className="pointer-events-auto min-h-[44px] rounded-full bg-[#FF0033] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF2791] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                >
                  {t("retryVideo")}
                </button>
              </div>
            )}
            <p
              role={status === "failed" ? "alert" : "status"}
              className={
                status === "ready" && !waiting
                  ? "sr-only"
                  : "absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full bg-black/75 px-4 py-1.5 text-xs font-medium text-white"
              }
            >
              {waiting && status !== "failed"
                ? t("videoBuffering")
                : t(
                    status === "loading"
                      ? "videoLoading"
                      : status === "recovering"
                        ? "videoRecovering"
                        : status === "failed"
                          ? "videoError"
                          : "videoReady",
                  )}
            </p>
          </>
        )}

        {/* Non-intrusive Auto-Failover Toast Badge */}
        {failoverToast && (
          <output
            aria-live="polite"
            data-tv-failover-toast
            className="pointer-events-none absolute right-3 top-3 z-40 rounded-full border border-amber-400/30 bg-[#121218]/90 px-3.5 py-1.5 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md"
          >
            {failoverToast}
          </output>
        )}

        {/* Center Action Feedback Ripple (Play / Pause / Seek) */}
        <output aria-live="polite" className="sr-only">
          {actionFeedback ?? ""}
        </output>
        {actionFeedback && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 animate-in fade-in zoom-in-75 duration-200"
          >
            <div className="bg-black/75 backdrop-blur-md text-white text-sm font-semibold px-4 py-2 rounded-full border border-white/10 shadow-2xl">
              {actionFeedback}
            </div>
          </div>
        )}

        {/* Minimal Floating Title (direct video only, never obscures iframes) */}
        {currentSource?.type === "direct" && (
          <div
            className={`absolute top-0 left-0 right-0 px-4 py-3 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between transition-opacity duration-300 motion-reduce:transition-none z-20 pointer-events-none ${
              showControls ? "opacity-100" : "opacity-0"
            }`}
          >
            <h2 className="text-[#F1F1F1] text-sm md:text-base font-medium truncate max-w-2xl">
              {tPlayer("floatingTitle", { series: seriesTitle, number: episodeNumber, title })}
            </h2>
          </div>
        )}

        {/* Overlay Custom Controls for Direct Video */}
        {currentSource?.type === "direct" && (
          <div
            className={`absolute bottom-0 left-0 right-0 p-3 pt-6 bg-gradient-to-t from-[#09090D]/95 via-[#09090D]/65 to-transparent transition-opacity duration-300 motion-reduce:transition-none z-20 ${
              showControls ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          >
            {/* Accessible YouTube / Crunchyroll Scrubber Progress Bar */}
            <div
              ref={scrubTrackRef}
              onMouseMove={handleTimelineMouseMove}
              onMouseLeave={handleTimelineMouseLeave}
              className="relative w-full h-3 flex items-center group/scrub mb-2"
            >
              {/* Floating Hover Time Tooltip */}
              {hoverTime !== null && (
                <div
                  className="absolute bottom-5 -translate-x-1/2 bg-[#121218]/95 text-[#F8FAFC] text-[11px] font-mono font-medium px-2 py-0.5 rounded pointer-events-none border border-[#272733] z-20"
                  style={{ left: `${hoverRatio * 100}%` }}
                >
                  {formatTime(hoverTime)}
                </div>
              )}

              {/* Background Track */}
              <div className="absolute inset-x-0 h-1 group-hover/scrub:h-1.5 bg-white/20 rounded-full transition-all motion-reduce:transition-none overflow-hidden pointer-events-none group-has-[:focus-visible]/scrub:ring-2 group-has-[:focus-visible]/scrub:ring-[#4BA8FF]">
                {/* Buffered Progress */}
                <div
                  className="absolute left-0 top-0 bottom-0 bg-white/30 transition-all duration-150"
                  style={{ width: `${bufferedPercent}%` }}
                />
                {/* Active Played Progress (YouTube New Red Gradient) */}
                <div
                  className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-[#FF0033] to-[#FF2791] transition-all"
                  style={{ width: `${currentPercent}%` }}
                />
              </div>

              {/* Scrubber Thumb */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-[#FF0033] ring-2 ring-white/90 rounded-full scale-0 group-hover/scrub:scale-100 group-has-[:focus-visible]/scrub:scale-100 transition-transform motion-reduce:transition-none pointer-events-none z-10"
                style={{ left: `${currentPercent}%` }}
              />

              {/* Semantic Native Range Input for WAI-ARIA and Keyboard Accessibility */}
              <input
                type="range"
                aria-label={t("seekPosition")}
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  const targetTime = Number(e.target.value);
                  if (videoRef.current) {
                    videoRef.current.currentTime = targetTime;
                    setCurrentTime(targetTime);
                  }
                }}
                onMouseDown={() => setIsScrubbing(true)}
                onMouseUp={() => setIsScrubbing(false)}
                onTouchStart={() => setIsScrubbing(true)}
                onTouchEnd={() => setIsScrubbing(false)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                aria-valuemin={0}
                aria-valuemax={duration || 100}
                aria-valuenow={currentTime}
                aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
              />
            </div>

            {/* Action Row */}
            <div className="flex items-center justify-between text-[#F8FAFC] text-sm">
              <div className="flex items-center gap-2">
                {/* Play/Pause Button */}
                <button
                  type="button"
                  onClick={togglePlay}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                  aria-label={withKey(isPlaying ? t("pause") : t("play"), PLAYER_KEYS.play)}
                  title={withKey(isPlaying ? t("pause") : t("play"), PLAYER_KEYS.play)}
                >
                  {isPlaying ? (
                    <Pause size={20} fill="currentColor" aria-hidden="true" />
                  ) : (
                    <Play size={20} fill="currentColor" aria-hidden="true" />
                  )}
                </button>

                {/* Step Backward 10s */}
                <button
                  type="button"
                  onClick={() => seekRelative(-10)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                  aria-label={withKey(ui("backward"), PLAYER_KEYS.backward)}
                  title={withKey(ui("backwardShort"), PLAYER_KEYS.backward)}
                >
                  <RotateCcw size={18} aria-hidden="true" />
                </button>

                {/* Step Forward 10s */}
                <button
                  type="button"
                  onClick={() => seekRelative(10)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                  aria-label={withKey(ui("forward"), PLAYER_KEYS.forward)}
                  title={withKey(ui("forwardShort"), PLAYER_KEYS.forward)}
                >
                  <RotateCw size={18} aria-hidden="true" />
                </button>

                {/* Prev / Next Episode Links */}
                {prevEpisodeHref && (
                  <Link
                    href={prevEpisodeHref}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                    title={t("previousEpisode")}
                    aria-label={t("previousEpisode")}
                  >
                    <SkipBack size={18} aria-hidden="true" />
                  </Link>
                )}
                {nextEpisodeHref && (
                  <Link
                    href={nextEpisodeHref}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                    title={t("nextEpisode")}
                    aria-label={t("nextEpisode")}
                  >
                    <SkipForward size={18} aria-hidden="true" />
                  </Link>
                )}

                {/* Volume / Mute */}
                <div className="flex items-center gap-1.5 group/vol">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                    aria-label={withKey(
                      isMuted || volume === 0 ? t("unmute") : t("mute"),
                      PLAYER_KEYS.mute,
                    )}
                    title={withKey(
                      isMuted || volume === 0 ? t("unmute") : t("mute"),
                      PLAYER_KEYS.mute,
                    )}
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX size={18} aria-hidden="true" />
                    ) : (
                      <Volume2 size={18} aria-hidden="true" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setVolume(v);
                      if (videoRef.current) {
                        videoRef.current.volume = v;
                        videoRef.current.muted = v === 0;
                      }
                      setIsMuted(v === 0);
                    }}
                    className="w-16 h-1 bg-white/30 appearance-none rounded-full cursor-pointer accent-[#FF0033] hidden group-hover/vol:block focus-visible:block transition-all"
                    aria-label={t("volume")}
                  />
                </div>

                {/* Timestamp Display */}
                <div className="shrink-0 whitespace-nowrap pl-1 font-mono text-xs tracking-tight text-[#F8FAFC]/85 tabular-nums">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </div>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-2">
                {/* CC / Subtitles Selector */}
                {subtitles.length > 0 && (
                  <div ref={subtitleMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowSubtitleMenu((prev) => !prev)}
                      className={`min-w-[44px] min-h-[44px] px-2 flex items-center justify-center gap-1 rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                        activeSubtitleLang !== null
                          ? "text-[#FF2791] bg-[#1A1A24]/90 border border-[#FF0033]/50"
                          : "text-[#A1A1B3] hover:text-[#F8FAFC]"
                      }`}
                      aria-label={tPlayer("captionsLabel")}
                      aria-haspopup="menu"
                      aria-expanded={showSubtitleMenu}
                      title={tPlayer("captionsTitle")}
                    >
                      <Subtitles size={16} aria-hidden="true" />
                      {activeSubtitleLang && (
                        <span className="text-[11px] font-mono uppercase text-[#F8FAFC]">
                          {activeSubtitleLang}
                        </span>
                      )}
                    </button>

                    {showSubtitleMenu && (
                      <div
                        role="menu"
                        aria-label={tPlayer("captionsMenu")}
                        className="absolute bottom-full right-0 mb-2 min-w-[160px] bg-[#121218]/95 backdrop-blur-md border border-[#272733] rounded-lg shadow-2xl py-1 z-30"
                      >
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={activeSubtitleLang === null}
                          onClick={() => selectSubtitle(null)}
                          className={`w-full min-h-[40px] px-3 text-left text-xs flex items-center justify-between gap-2 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                            activeSubtitleLang === null
                              ? "bg-[#FF0033]/20 text-white font-semibold"
                              : "text-[#A1A1B3] hover:text-[#F8FAFC] hover:bg-[#1A1A24]"
                          }`}
                        >
                          <span>{t("captionsOff")}</span>
                          <span className="text-[11px] font-mono uppercase">
                            {t("captionsOffBadge")}
                          </span>
                        </button>
                        {subtitles.map((sub) => {
                          const isSelected = activeSubtitleLang === sub.srcLang;
                          return (
                            <button
                              key={sub.srcLang}
                              type="button"
                              role="menuitemradio"
                              aria-checked={isSelected}
                              onClick={() => selectSubtitle(sub.srcLang)}
                              className={`w-full min-h-[40px] px-3 text-left text-xs flex items-center justify-between gap-2 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                                isSelected
                                  ? "bg-[#FF0033]/20 text-white font-semibold"
                                  : "text-[#A1A1B3] hover:text-[#F8FAFC] hover:bg-[#1A1A24]"
                              }`}
                            >
                              <span className="truncate">{sub.label}</span>
                              <span className="text-[11px] font-mono uppercase text-[#FF2791]">
                                {sub.srcLang}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Ambient Mode Toggle */}
                <button
                  type="button"
                  onClick={() => setAmbientMode((prev) => !prev)}
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                    ambientMode ? "text-[#FF2791]" : "text-[#A1A1B3] hover:text-[#F8FAFC]"
                  }`}
                  aria-pressed={ambientMode}
                  aria-label={tPlayer("ambientMode")}
                  title={tPlayer("ambientLighting")}
                >
                  <Sparkles size={17} aria-hidden="true" />
                </button>

                {/* Frame Capture (PNG) */}
                <button
                  type="button"
                  onClick={captureFrame}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                  aria-label={tPlayer("captureFrame")}
                  title={tPlayer("captureFrame")}
                >
                  <Camera size={18} aria-hidden="true" />
                </button>

                {/* Animated Clip / GIF Capture (3s WebM) */}
                <button
                  type="button"
                  onClick={captureClip}
                  disabled={isRecordingClip}
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                    isRecordingClip ? "text-[#FF0033] animate-pulse" : "hover:text-[#FF2791]"
                  }`}
                  aria-label={
                    isRecordingClip ? tPlayer("clipRecordingLabel") : tPlayer("captureClip")
                  }
                  title={tPlayer("captureClip")}
                >
                  <Clapperboard size={18} aria-hidden="true" />
                </button>

                {/* Compact Playback Speed toggle pill (cycles 0.5× → 2×, zero native select chrome) */}
                <button
                  type="button"
                  onClick={() => {
                    const rates = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
                    const idx = rates.indexOf(playbackRate as (typeof rates)[number]);
                    const next = rates[(idx + 1) % rates.length] ?? 1;
                    setPlaybackRate(next);
                    if (videoRef.current) videoRef.current.playbackRate = next;
                  }}
                  aria-label={t("speed")}
                  title={`${t("speed")} : ${playbackRate}×`}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md px-2.5 text-xs font-mono font-semibold tabular-nums text-[#F8FAFC] hover:bg-white/10 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] cursor-pointer"
                >
                  {playbackRate}×
                </button>

                {/* Theater Mode Toggle */}
                <button
                  type="button"
                  onClick={toggleTheater}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                  aria-label={withKey(
                    isTheater ? t("exitTheater") : t("theater"),
                    PLAYER_KEYS.theater,
                  )}
                  title={withKey(isTheater ? t("exitTheater") : t("theater"), PLAYER_KEYS.theater)}
                >
                  <RectangleHorizontal size={18} aria-hidden="true" />
                </button>

                {/* Fullscreen Toggle */}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#FF2791] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                  aria-label={withKey(t("fullscreen"), PLAYER_KEYS.fullscreen)}
                  title={withKey(t("fullscreen"), PLAYER_KEYS.fullscreen)}
                >
                  {isFullscreen ? (
                    <Minimize2 size={18} aria-hidden="true" />
                  ) : (
                    <Maximize2 size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Source Selector Bar Below Stage (Never Overlays Video or Iframes) */}
      {sources.length > 0 && (
        <fieldset
          data-tv-sources
          className="m-0 flex flex-wrap items-center gap-2 rounded-xl border-0 bg-[#181818] px-3 py-2 ring-1 ring-white/[0.07]"
        >
          <legend className="sr-only">{tPlayer("sourcesLegend")}</legend>
          <span aria-hidden="true" className="text-xs font-medium text-[#A1A1AA] mr-1">
            {tPlayer("sources")}
          </span>
          {sources.map((src, idx) => {
            const isFailed = failedIndices.has(idx);
            return (
              <button
                key={src.id}
                type="button"
                data-tv-source-btn
                data-tv-source-failed={isFailed ? "true" : undefined}
                onClick={() => handleSelectSource(idx)}
                aria-pressed={activeSourceIndex === idx}
                className={`min-h-[36px] px-3.5 text-xs font-medium rounded-full transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                  activeSourceIndex === idx
                    ? "bg-[#F1F1F1] text-[#0F0F0F] font-semibold"
                    : isFailed
                      ? "bg-white/[0.04] text-[#71717A] line-through hover:bg-white/[0.1] hover:text-[#E4E4E7]"
                      : "bg-white/[0.08] text-[#E4E4E7] hover:bg-white/[0.14]"
                }`}
                aria-label={t("playerTitle", { number: idx + 1, name: src.name })}
              >
                {src.name}
              </button>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
