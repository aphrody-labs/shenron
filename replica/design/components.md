# Shenron Component Specifications (`replica/design/components.md`)

Synthesized from:
- **DeepMind Genie 4** (editorial obsidian surfaces `#121317` / `#18191D`, monochrome inverted primary pills, `16px`/`24px` rounded media stages, double-ring keyboard focus)
- **Dragon Ball Super: Beerus** (celestial antique gold `#BEAF62` / `#EDC760` 1px hairlines, `45deg` diamond markers, persistent `50px` language rail)
- **Bandai Namco Xenoverse 3** (50/50 asymmetric feature splits, glowing gold video stage perimeter, sky-blue metadata labels, interactive split-stage episode/news selector)

---

```
Button
  variants  primary (monochrome #F8F9FC/#121317), gold (#EDC760/#121317), secondary (#212226/#F8F9FC), ghost
  sizes     sm 36px, md 40px, lg 48px
  states    default, hover (+6% surface overlay), active, focus-visible (double-ring 2px #121317 + 4px #F8F9FC), disabled, loading
  tokens    radius pill, font sm/600, motion fast
  a11y      real <button> or <a>, min touch target 40x40px, aria-busy on loading
  used on   S01, S02, S03, S04, S05, S06

CategoryChipStrip
  variants  single-row horizontal scrollable strip (YouTube / DeepMind filter bar)
  sizes     36px height, 14px horizontal padding
  states    active (#F8F9FC bg, #121317 ink), inactive (#212226 bg, #F8F9FC ink), hover, focus-visible
  tokens    radius sm (8px), gap 8px, font xs/600
  a11y      <nav aria-label="...">, aria-current="page" on active link, keyboard scrollable
  used on   S01, S02, S03, S04, S05

VideoStage
  variants  standard (16:9 rounded-md 16px, gold-edge hover), theater (full-width max-h-82vh), hero-teaser (rounded-lg 24px, gold 1px perimeter)
  states    idle/poster, buffering, playing, paused, failover (auto-step to next source), error (all sources failed), fullscreen
  tokens    bg #000000, scrub active accent-playback (#FF0033), shadow stage
  a11y      shortcuts k/space/j/l/m/c/t/f, aria-live polite feedback, iframe strictly contained (absolute inset-0)
  used on   S02, S03, S04

SourceBar
  variants  dedicated horizontal strip directly below VideoStage (never overlays video or iframe)
  states    active (#F8F9FC/#121317), available (#212226/#F8F9FC), failed (strikethrough + muted), hover, focus-visible
  tokens    bg surface (#18191D), border 1px border (#2F3034), radius md (16px), pill buttons
  a11y      role="group" aria-label="Sources de lecture", aria-pressed on active source
  used on   S02, S03

LanguageRail
  variants  persistent 50px left edge rail (desktop) / compact header selector (mobile) — inspired by DBS Beerus
  states    active locale (accent #EDC760 + diamond marker), inactive (#B2BBC5), hover, focus-visible
  tokens    bg bg (#121317), border-right 1px accent-gold (#BEAF62)/30
  a11y      <nav aria-label="Langue">, real BCP 47 hreflang links (/fr, /en, /ja)
  used on   Global Shell (S01–S06)

SplitShowcaseRow
  variants  alternating 50/50 media + narrative editorial band — inspired by Xenoverse 3 & Genie 4
  states    default, hover on media CTA, reduced-motion static
  tokens    max-width 1440px, divider 1px accent-gold (#BEAF62)/25, body measure 65ch
  a11y      semantic <section> + <h2> (zero eyebrow kickers), explicit 16:9 media container (CLS 0)
  used on   S01, S05, S06

RelatedBentoPanel
  variants  rounded-lg (24px) elevated #18191D container with asymmetric 2-column hairline-divided list — inspired by Genie 4
  states    default, hover (text-muted -> text), focus-visible
  tokens    bg surface (#18191D), divider 1px rgba(230,234,240,0.06), radius lg (24px)
  a11y      semantic <ul>/<li>, clear link hit area, tabular dates
  used on   S02, S03, S04, S05
```
