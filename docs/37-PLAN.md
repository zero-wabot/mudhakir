# Build plan

## Stack

| Layer | Choice | Why |
|---|---|---|
| UI | plain HTML + CSS + ES modules | no build step, no dependency to break, deploys anywhere static |
| Arabic OCR | Tesseract.js 5 + `tessdata_fast/ara`, self-hosted in `vendor/` | runs in the browser, free, works offline, the student's photos never leave the device |
| Analysis | local engine (`src/engine.js`) | works with zero setup, zero cost, zero network |
| Analysis (optional) | any OpenAI-compatible endpoint | one adapter covers Groq, OpenRouter, Google AI Studio, Cerebras, Ollama |
| Hosting | GitHub Pages | free, no card, one click from the repo |
| Install / offline | web app manifest + service worker | pre-caches all 27 app files, so it installs to the home screen and runs with no network |

## What runs where

Everything runs in the student's browser. There is no backend, no database and no server to pay
for. The only outbound request in the whole app is the optional call to the LLM endpoint the user
configures themselves; with no key configured, the app makes zero network requests after the page
loads.

## What is honest about the limits

- No paid API credit exists for this project. So the default path is a local, extractive engine:
  real output, real questions, real plan, no invoice. It is weaker than a language model at
  reasoning, and the app says so on the page, not only in the README.
- The model call is **swappable** by design: base URL + model + key in Settings. Free tiers change
  and services retire (GitHub Models was retired in July 2026); a single hard-coded provider would
  have made the project dead on arrival.
- If the configured endpoint fails, the app falls back to the local engine and tells the user
  instead of showing an error page.

## Four-day build order

**Day 1 — skeleton and the real core.** Page shell in RTL, input box, and the local engine working
end to end on pasted text: sentence splitting, Arabic normalisation, term scoring, summary,
questions, plan. Ship it working before adding anything.

**Day 2 — photo input.** Vendor Tesseract.js and the Arabic traineddata, wire the upload →
preview → progress → editable text flow, and add the sample photo so the flow is testable without a
camera. Verify OCR on a rendered textbook page.

**Day 3 — the optional model layer.** Provider presets, settings dialog, model listing, connection
test, prompt with a strict JSON schema, tolerant parsing and validation, fallback to the local
engine on failure. Keep the local engine as the guaranteed path.

**Day 4 — polish, print sheet, and submission.** Print stylesheet, copy-to-clipboard, checked-off
plan tasks, empty and error states, self-test page, README, Devpost write-up, demo video script,
and the Pages deployment.
