# مُذاكِر (Mudhakir) — from a photo of the lesson to a revision plan

An Arabic-first study tool for Egyptian secondary-school students. A student photographs a page
of their textbook (or pastes text), and gets back three things: a **summary**, **comprehension
questions that grade themselves**, and a **day-by-day revision plan** that revisits earlier days.

Built for **Ryze Hacks 2026 — AI in Education track**.

> عربي بالكامل · يعمل بدون أي مفتاح أو كارت · كل حاجة بتشتغل في المتصفح · يتثبّت على الموبايل ويشتغل أوفلاين

![Mudhakir — summary, self-grading questions and a day-by-day revision plan](docs/screenshot.jpg)

---

## The problem

A secondary-school student in Egypt reads a 4-page lesson, closes the book, and cannot recall it.
The problem is not reading speed. Nothing turns the lesson into something testable: no summary to
re-read, no questions to check understanding, no plan that spreads revision over days. So revision
turns into reading the whole thing again from page one.

Mudhakir turns the material the student already has into those three things, in under ten seconds.

## What it does

1. **Input** — paste lesson text, or upload/photo a page. Photos are read with Arabic OCR
   (Tesseract, running locally in the browser).
2. **Summary** — the most content-dense sentences of the lesson, in their original order, plus the
   key terms.
3. **Comprehension questions** — multiple-choice items built from the lesson itself, with instant
   feedback and the original sentence as the explanation, plus short-answer questions with model
   answers.
4. **Revision plan** — the lesson split across days, each day opening with a 5-minute review of the
   previous one (spaced repetition), ending with a full self-test day. Tasks are checkable, and the
   whole result prints as a single revision sheet.

## How it works

```
browser only
 photo ──► Tesseract.js (ara) ──► text ─┐
 paste ────────────────────────────────►│
                                        ▼
                          ┌──────────────────────────┐
                          │ analysis layer           │
                          │  A) local engine         │
                          │  B) any LLM (optional)   │
                          └──────────────────────────┘
                                        │
                                        ▼
                        summary · questions · plan
```

**A. The local engine (`src/engine.js`)** — no key, no network, no account. Arabic text is
normalised (diacritics stripped, alef/ya/ta-marbuta unified, common prefixes and suffixes
removed), split into sentences, and scored by term frequency. The summary keeps the highest-scoring
sentences in document order. Questions blank a key term out of an important sentence and offer three
distractors drawn from the same lesson, preferring distractors of the same kind (definite noun vs
verb) so the choices are actually confusing. The plan distributes sentences across days.

**B. A language model (optional)** — the app speaks the OpenAI-compatible chat-completions
protocol, so any free-tier endpoint works: Groq, OpenRouter `:free` models, Google AI Studio,
Cerebras, or a local Ollama. The key is stored in the browser's `localStorage` and never leaves the
device except to the endpoint the user chose. If the endpoint errors, the app falls back to the
local engine instead of showing a dead page.

The UI is plain HTML/CSS/ES modules. No build step, no framework, no bundler, no server.

**Installable and offline.** Mudhakir is a PWA: a web-app manifest with 192/512 and maskable icons,
and a service worker that pre-caches the whole app (fonts, the OCR worker, the wasm core and the
Arabic language data - 27 files). After the first visit it installs to the home screen, opens
full-screen without an address bar, and every feature keeps working with the network switched off:
the demo, the analysis, and photo OCR. The only thing that needs the network is the optional
language-model endpoint, because that is not our server to cache.

## Run it

**Live (GitHub Pages):** `Settings → Pages → Deploy from branch → main / (root)` on this repo, then
open `https://<your-username>.github.io/mudhakir/`.

**Locally:**

```bash
git clone <this repo>
cd mudhakir
python3 -m http.server 8000
# open http://localhost:8000
```

`?demo=1` runs the built-in sample lesson immediately.

## Honest limits

- The local engine is **extractive**, not generative. It picks and re-arranges sentences that are
  already in the lesson; it cannot explain a concept that is not written there. It is useful for
  recall, not for understanding something new.
- Arabic OCR depends on image quality. Printed textbook pages read well; handwriting does not. The
  extracted text is always shown in an editable box so the student can fix a word before analysing.
- The generated questions are fill-in-the-blank and definition items, not exam-grade reasoning
  questions. Plugging in a language model raises that ceiling; the UI is the same.
- No accounts, no sync, no storage of lessons. Reloading the page loses the result.

## Project structure

```
index.html              the app
assets/styles.css       styling (RTL, print stylesheet)
src/engine.js           local analysis engine (summary, questions, plan)
src/providers.js        OpenAI-compatible provider layer + response validation
src/ocr.js              Arabic OCR wrapper (Tesseract.js)
src/sample.js           the built-in demo lesson
vendor/tesseract/       Tesseract.js worker, wasm core and Arabic language data (self-hosted)
manifest.webmanifest    PWA manifest (name, icons, standalone display)
sw.js                   service worker: pre-caches the app for offline use
icons/                  app icons (192, 512, maskable, apple-touch)
samples/                sample textbook page + the HTML that renders it
tests/selftest.html     runs the engine and OCR checks in the browser and prints PASS/FAIL
docs/                   submission write-up, demo-video script, build plan
```

Self-test: open `tests/selftest.html` through the local server and read the report at the top.

Offline check: open the app once, then turn the network off and reload - the demo, the analysis and
the photo OCR all still run.

## Built with

HTML · CSS · vanilla JavaScript (ES modules) · Tesseract.js 5 with `tessdata_fast` Arabic ·
optional OpenAI-compatible LLM endpoint. No paid services, no build tooling.

## License

MIT — see `LICENSE`.
