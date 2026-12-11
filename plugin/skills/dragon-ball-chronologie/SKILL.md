---
name: dragon-ball-chronologie
description: "Query Dragon Ball editorial timelines, narrative continuities (manga-canon, anime-toei, movies-dbz, xenoverse), sagas, arcs, battles, tournaments, and character variants by saga."
---

# Dragon Ball Timelines, Sagas & Events

Use this skill for watch order, reading order, internal `Age` dates, saga/arc boundaries, battles, tournaments, and form progression by saga. Never reconstruct chronology from memory or broadcast dates.

## Live Tools & Endpoints

| Need | MCP Tool | REST Endpoint | Public Page |
| --- | --- | --- | --- |
| Official editorial timeline | `dragonball.timeline` | `GET /api/timeline` | `https://dragonballfr.com/timeline` |
| Era-filtered timeline events | `dragonball.timeline` | `GET https://api.dragonballfr.com/api/v1/wiki/timeline/events?era=<era>` | `https://tv.dragonballfr.com/timeline` |
| Interactive timeline atlas | — | `GET https://api.dragonballfr.com/api/v1/wiki/timeline/atlas` | `https://dragonballfr.com/timeline` |
| Narrative continuities | `dragonball.wiki_timelines` | `GET /api/wiki/timelines` | `https://dragonballfr.com/wiki/sagas` |
| Battles & tournaments | `dragonball.wiki_events` | `GET /api/wiki/events` | `https://dragonballfr.com/wiki/arcs` |
| Character forms by saga | `dragonball.wiki_variants` | `GET /api/wiki/variants` | `https://dragonballfr.com/wiki/transformations` |

## Rules

- Always specify which continuity applies (`manga-canon`, `anime-toei`, `movies-dbz`, `xenoverse`).
- Cross-check non-manga works with `dragonball.canon_check` (`https://dragonballfr.com/wiki/canon`).
- If live endpoints are unreachable, explicitly mark timeline years as `unestablished` (they are not embedded in offline `faits.json`).
