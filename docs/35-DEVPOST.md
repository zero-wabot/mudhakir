# Devpost submission text

> Copy each block into the matching field on the Devpost project page.

## Project name

مُذاكِر (Mudhakir)

## Elevator pitch (tagline, max ~200 chars)

A student photographs a page of their textbook and gets a summary, self-grading comprehension
questions and a day-by-day revision plan. Arabic-first, runs in the browser, no account needed.

## Track

AI in Education

## Inspiration

In Egypt, a secondary-school student revises by reading the lesson again, from the first line. There
is no summary to re-read the night before the exam, no questions to show whether the material
actually landed, and no plan that spreads revision over days. Private tutoring and paid revision
apps are the usual answer, and both cost money most families do not have.

The material is already there. The missing step is turning four pages of text into something a
student can test themselves with.

## What it does

Mudhakir takes a lesson in whatever form the student has it — a photo of the textbook page, or
pasted text — and returns three things:

1. **A summary** of the lesson's most content-dense sentences, in their original order, plus the
   key terms.
2. **Comprehension questions** built from the lesson itself. Multiple-choice items with instant
   right/wrong feedback, the original sentence as the explanation, and a running score. Then
   short-answer questions with model answers behind a reveal button.
3. **A revision plan** that splits the lesson across days and opens every day with a five-minute
   review of the previous one, ending with a full self-test day. Tasks are checkable, and the whole
   result prints as one revision sheet the student can carry.

The Arabic OCR runs in the browser, so a student's photos never leave their phone. The extracted
text is always shown in an editable box first, because OCR makes mistakes and the student should
catch them before the analysis runs.

## How we built it

No build step, no framework, no backend: plain HTML, CSS and ES modules, hosted as a static site.

**Photo to text:** Tesseract.js with the `tessdata_fast` Arabic model, self-hosted in the repo so
the app works offline and the images never get uploaded.

**Installable, and offline:** Mudhakir is a PWA with a manifest and a service worker that pre-caches
the entire app, including the OCR engine and the Arabic language data. A student can install it to
their home screen, open it full-screen, and use every feature on a phone with no data at all.

**Text to output:** a local analysis engine. Arabic text is normalised (diacritics stripped,
alef/ya/ta-marbuta unified, common prefixes and suffixes removed so "الضوئي" and "الضوئية" count as
one term), split into sentences, and scored by term frequency. The summary keeps the top-scoring
sentences in document order. Questions blank a key term out of an important sentence and draw three
distractors from the same lesson, preferring distractors of the same kind (definite noun vs verb)
so the options are genuinely confusing. The plan distributes the lesson across days.

**Optional language model:** the app speaks the OpenAI-compatible chat-completions protocol, so any
free-tier endpoint plugs in — Groq, OpenRouter's free models, Google AI Studio, Cerebras, or a local
Ollama — from a settings dialog. The key lives in the browser's local storage. If the endpoint
fails, the app falls back to the local engine and says so, instead of showing a dead page.

## Challenges we ran into

- **No API budget.** Every "free" credit programme we looked at wanted a card or a registered
  company, and one provider we planned around (GitHub Models) was retired before we started. So the
  default path had to be good enough on its own, with the model as an upgrade rather than a
  dependency. That decision shaped the whole architecture.
- **Arabic is hard to match.** Without normalisation, "الضوئي" and "الضوئية" and "ضوء" never line
  up, and the frequency scoring falls apart. Stripping the article and the common suffixes was the
  single change that made the output stop looking random.
- **Bad questions are worse than no questions.** The first version blanked any word, so the answer
  was sometimes a preposition, and the distractors were unrelated words from other sentences.
  Filtering candidates by term frequency, refusing sentences where the term appears twice, and
  matching distractors by word kind fixed most of it.
- **Arabic OCR is unforgiving.** Rendered textbook pages read well; a photo at an angle does not.
  Keeping the extracted text editable, and testing against a real rendered page instead of clean
  pasted text, caught this early.

## Accomplishments we're proud of

- It works with no account, no key, no card, and no internet — the whole pipeline runs on the
  student's device.
- The questions are generated from the student's own lesson, in Arabic, with explanations, not from
  a fixed question bank.
- The honest-limits panel is on the page, not buried in a README: students can see what the tool
  can and cannot do.

## What we learned

That the constraint was the design. With no budget for inference, the interesting problem stopped
being "which model" and became "how much can you get out of the text itself, honestly" — and that
turned out to be a lot more than expected.

## What's next

- A real spaced-repetition schedule across lessons, not just within one.
- Question types that test reasoning (compare, cause, apply) once a model layer is affordable.
- Saving the plan locally so a student can come back to it the next day.
- Reading handwriting, which is what most students' notes actually are.

## Built with

HTML, CSS, JavaScript (ES modules), Tesseract.js, tessdata_fast Arabic, Service Worker + Web App
Manifest (PWA), optional OpenAI-compatible LLM endpoint.

## Try it out

Live demo: `<GitHub Pages URL>`
Code: `<repository URL>`

---

# نسخة عربية قصيرة (لو حبيت تحطها في الوصف)

**مُذاكِر** بياخد صورة من صفحة كتابك أو نص الدرس، ويرجّعلك تلات حاجات: ملخص، أسئلة فهم بتصحح
نفسها وبتشرح ليه الإجابة صح، وخطة مراجعة مقسمة على أيام كل يوم فيها مراجعة لليوم اللي قبله.

كل حاجة بتشتغل في المتصفح: قراءة الصور بتحصل على جهازك، والدرس مش بيتبعت لأي مكان. ومن غير أي
مفتاح أو حساب أو كارت، فيه محرك تحليل محلي بيطلع النتيجة. ولو عندك مفتاح مجاني من أي خدمة موديلات،
تقدر توصله من الإعدادات وتاخد جودة أعلى.

الحد بصراحة: المحرك المحلي بيستخلص من النص اللي قدامه، مش بيفهم أكتر منه. وقراءة الصور بتعتمد على
وضوح الصورة، عشان كده النص المستخرج بيتحط في خانة تعديل قبل التحليل.
