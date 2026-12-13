# مُذاكِر (Mudhakir) — from a photo of the lesson to a revision plan

An Arabic-first study tool for Egyptian secondary-school students. A student photographs a page
of their textbook (or pastes text), and gets back three things: a **summary**, **comprehension
questions that grade themselves**, and a **day-by-day revision plan** that revisits earlier days.

Built for **Ryze Hacks 2026 — AI in Education track**.

> عربي بالكامل · يعمل بدون أي مفتاح أو كارت · يتثبّت على الموبايل ويشتغل أوفلاين

Live demo: **https://zero-wabot.github.io/mudhakir/** (or `?demo=1` to run the sample lesson straight away)

---

## The problem

A secondary-school student in Egypt reads a four-page lesson, closes the book, and cannot recall it.
The problem is not reading speed. Nothing turns the lesson into something testable: no summary to
re-read, no questions to check understanding, no plan that spreads revision over days. So revision
turns into reading the whole thing again from page one.

Mudhakir turns the material the student already has into those three things, in a few seconds.

## What it does

1. **Input** — paste lesson text, or photograph a page. Photos are read with Arabic OCR
   (Tesseract) running locally in the browser; the extracted text is shown in an editable box first,
   because OCR makes mistakes and the student should catch them before analysing.
2. **Summary** — the most content-dense sentences of the lesson, in their original order, plus the
   key terms.
3. **Comprehension questions** — multiple-choice items built from the lesson itself, with instant
   right/wrong feedback, the original sentence as the explanation, and a running score. Then
   short-answer questions with model answers behind a reveal button.
4. **Revision plan** — the lesson split across days, each day opening with a five-minute review of
   the previous one (spaced repetition), ending with a full self-test day. Tasks are checkable, and
   the whole result prints as one revision sheet.

## What is actually AI here, and what is not

By default, **nothing calls a model**. The summary, the questions and the plan are computed by
deterministic text analysis in `src/engine.js`: Arabic normalisation (diacritics stripped,
alef/ya/ta-marbuta unified, common prefixes and suffixes removed), term-frequency scoring, sentence
selection, cloze generation and a fixed revision schedule. It is arithmetic on the text the student
already has, not generation, and it runs entirely on the device.

A language model is an **optional add-on**. If the student pastes a key for any OpenAI-compatible
endpoint in Settings, the same input goes to that model instead, and the badge in the header always
says which of the two produced the result. With no key configured, the app never sends the lesson
anywhere.

## Installable, and offline

Mudhakir is a PWA: a web app manifest with 192/512 and maskable icons, and a service worker that
pre-caches the whole app (fonts, the OCR worker, the wasm core and the Arabic language data). After
the first visit it installs to the home screen, opens full-screen without an address bar, and the
demo, the analysis and the photo OCR all keep working with the network switched off.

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

**A. The local engine (`src/engine.js`)** — no key, no network, no account. Sentences are scored by
term frequency; the summary keeps the highest-scoring ones in document order; questions blank a key
term out of an important sentence and draw three distractors from the same lesson, preferring
distractors of the same kind (definite noun vs verb) so the options are genuinely confusing; the
plan distributes the lesson across days.

**B. A language model (optional)** — the app speaks the OpenAI-compatible chat-completions protocol,
so any free-tier endpoint works: Groq, OpenRouter free models, Google AI Studio, Cerebras, or a
local Ollama. The key is stored in the browser's local storage and never leaves the device except to
the endpoint the student chose. If the endpoint errors, the app falls back to the local engine and
says so instead of showing a dead page.

The UI is plain HTML, CSS and ES modules. No build step, no framework, no bundler, no server.

## Run it

**Live:** https://zero-wabot.github.io/mudhakir/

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
  already in the lesson; it cannot explain a concept that is not written there. Useful for recall,
  not for understanding something new.
- Arabic OCR depends on image quality. Printed textbook pages read well; handwriting does not.
- The generated questions are fill-in-the-blank and definition items, not exam-grade reasoning
  questions. Connecting a language model raises that ceiling; the UI is the same.
- No accounts, no sync, no storage of lessons. Reloading the page loses the result.

## Project structure

```
index.html              the app
manifest.webmanifest    PWA manifest
sw.js                   service worker: pre-caches the app for offline use
assets/styles.css       styling (RTL, print stylesheet) + self-hosted Cairo font
icons/                  app icons (192, 512, maskable, apple-touch)
src/engine.js           local analysis engine (summary, questions, plan)
src/providers.js        OpenAI-compatible provider layer + response validation
src/ocr.js              Arabic OCR wrapper (Tesseract.js)
src/sample.js           the built-in demo lesson
vendor/tesseract/       Tesseract.js worker, engine and Arabic language data
samples/                sample textbook page + the HTML that renders it
tests/selftest.html     in-browser engine and OCR checks, prints PASS/FAIL
docs/                   submission write-up, demo-video script, build plan
```

## Built with

HTML · CSS · vanilla JavaScript (ES modules) · Tesseract.js 5 with `tessdata_fast` Arabic · Service
Worker and Web App Manifest · optional OpenAI-compatible LLM endpoint. No paid services.

## License

MIT — see `LICENSE`.
