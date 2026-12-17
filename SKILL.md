---
name: awesome-pixverse-v7-prompts
description: Browse and reuse verified PixVerse V7 video prompts (4-60s up to 2K, 0.1s timestamp cues, multi-reference images/videos/audio) and call pixverse-v7 via BeatAPI at 5% off official rates.
---

# PixVerse V7 Prompt Gallery & API Skill

Use this skill when designing multi-shot 4–60s video prompts for **PixVerse V7** (`pixverse-v7`) or calling PixVerse V7 through BeatAPI's unified REST gateway.

## BeatAPI Gateway Contract (`pixverse-v7`)
- Endpoint: `POST https://api.beatapi.io/v1/videos/tasks`
- Auth: `Authorization: Bearer $BEATAPI_API_KEY`
- Required: `model: "pixverse-v7"`, `prompt` (up to 5,000 chars), and at least one reference (`reference_images` up to 30, `reference_videos` up to 5, or `reference_audios` up to 5). Text-only and first/last-frame `images` requests are rejected before billing.
- Parameters: `duration` (`4`–`60` integer seconds), `resolution` (`480p` | `720p` | `1080p` | `2K`), `aspect_ratio` (`16:9` | `9:16` | `1:1` | `4:3` | `3:4` | `3:2` | `2:3`), `generate_audio` (`true` by default).
- Docs & Pricing: `https://beatapi.io/pixverse-v7-api` · `https://docs.beatapi.io/api-reference/video-api/pixverse-v7`

## Prompt Catalog
- Full machine-readable manifest: `data/cases.json`
- Per-case prompt & attribution cards: `prompts/<slug>.md`
- Prompts labeled `not-publicly-shared` intentionally leave the prompt body empty rather than reverse-engineering unverified text.
