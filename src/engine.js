/**
 * engine.js — محرك التحليل المحلي (يعمل بدون إنترنت وبدون أي مفتاح).
 *
 * الفكرة: بدل ما نحتاج موديل لغوي عشان نطلع ملخص وأسئلة وخطة، بنستخدم
 * تحليل نصي كلاسيكي على العربية:
 *   1. تطبيع النص (شيل التشكيل وتوحيد الألف والياء) + تجريد السوابق واللواحق
 *      عشان «الضوئي» و«الضوئية» يتحسبوا نفس المصطلح.
 *   2. تقسيم لجمل، وحساب تكرار المصطلحات.
 *   3. الملخص: أهم الجمل اللي فيها أعلى تركيز مصطلحات.
 *   4. الأسئلة: ناخد جملة مهمة، نفضّي مصطلح منها، ونحط ٣ بدائل من نفس الدرس.
 *   5. الخطة: نقسم الدرس على أيام، وكل يوم فيه مراجعة لليوم اللي قبله (تكرار متباعد).
 *
 * الحد الصريح: ده استخلاص من النص نفسه، مش فهم. مفيش استنتاج خارج اللي مكتوب.
 */

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/** تطبيع للبحث والمقارنة فقط — النص المعروض بيفضل زي ما هو. */
export function normalizeAr(str) {
  return (str || '')
    .replace(TASHKEEL, '')
    .replace(/[إأآٱا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** مفتاح المصطلح: نشيل «ال» التعريف واللواحق الشائعة. */
export function termKey(word) {
  let k = normalizeAr(word);
  k = k.replace(/^وال/, '').replace(/^بال/, '').replace(/^كال/, '').replace(/^فال/, '').replace(/^لل/, '').replace(/^ال/, '');
  k = k.replace(/(ه|ات|ين|ون|يه)$/u, '');
  return k;
}

const STOPWORDS = new Set(`
في من على عن الى إلى مع هذا هذه ذلك تلك التي الذي الذين اللاتي هو هي هما هم هن انا أنا انت أنت انتم أنتم نحن
كان كانت يكون تكون كانوا يكونوا ليس ليست قد لقد ثم او أو و ف ب ل ك ما لا لم لن ان إن أن اذا إذا كل بعض غير بين
عند عندما حيث كما حتى ايضا أيضا لكن لكنه بل قبل بعد فوق تحت امام أمام خلف حول خلال دون بدون سوف سوي
هناك هنا الان الآن اكثر أكثر اقل أقل جدا نفس ذات ذاته اي أي به بها بهم له لها لهم منه منها منهم عليه عليها
عليهم اليه إليها فيه فيها فيهم وهذا وهذه وذلك والتي والذي وهو وهي
كذلك مثلا مثل تقريبا حوالي شئ شيء اشياء أشياء امر أمر حال حالة نوع انواع أنواع
وتكون ويعتبر تعتبر يعتبر تعد يعد اصبح أصبح تصبح يصبح
عباره عبارة يمكن ممكن لازم يجب علينا عنه عنها
هذه هؤلاء اول أول ثاني ثالث اخر آخر الاخير الأخير ولكن فان فإن وان وإن اذ إذ بينما
سنة سنه عام عاما يوم يوما شهر جزء جزئين مرحله عملية عمليه طريقه طريقة نتيجه نتيجة مجموعه مجموعة عدد شكل مثال درس نص
التي فيها منها اليها عليها فيها بينه بينها لكل منها وذلك
`.trim().split(/\s+/).filter(Boolean));

function isStop(w) { return STOPWORDS.has(termKey(w)) || STOPWORDS.has(normalizeAr(w)); }

function words(text) {
  return (text || '').match(/[\p{L}\p{N}]+/gu) || [];
}

/** تقسيم النص لجمل مفيدة. */
export function splitSentences(text) {
  const clean = (text || '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n');
  const rough = clean.split(/(?<=[.!?؟؛])\s+|\n+/);
  const out = [];
  for (let s of rough) {
    s = s.trim();
    if (!s) continue;
    if (s.length > 230 && s.includes('،')) {
      let buf = '';
      for (const piece of s.split(/(?<=،)\s+/)) {
        if ((buf + ' ' + piece).trim().length > 200 && buf) { out.push(buf.trim()); buf = piece; }
        else buf = (buf + ' ' + piece).trim();
      }
      if (buf.trim()) out.push(buf.trim());
    } else {
      out.push(s);
    }
  }
  return out.filter(s => (s.replace(/[^\p{L}\p{N}]/gu, '').length >= 18));
}

/**
 * جدول المصطلحات: مفتاح المصطلح ← { count, surfaces: Map<النص الأصلي, عدد> }
 * بنحتفظ بالنص الأصلي عشان نعرض كلام حقيقي، ونطابق بالمفتاح عشان نصطاد التصريفات.
 */
function buildTerms(sents) {
  const terms = new Map();
  for (const s of sents) {
    for (const w of words(s)) {
      const n = normalizeAr(w);
      if (n.length < 3 || isStop(n) || /^\d+$/.test(n)) continue;
      const key = termKey(w);
      if (!key || key.length < 3 || isStop(key)) continue;
      let entry = terms.get(key);
      if (!entry) { entry = { count: 0, surfaces: new Map() }; terms.set(key, entry); }
      entry.count += 1;
      entry.surfaces.set(w, (entry.surfaces.get(w) || 0) + 1);
    }
  }
  return terms;
}

function displayOf(entry) {
  let best = '', bestN = 0;
  for (const [surface, n] of entry.surfaces) {
    if (n > bestN || (n === bestN && surface.length > best.length)) { best = surface; bestN = n; }
  }
  return best;
}

function sentenceScore(s, terms) {
  const ws = words(s);
  if (!ws.length) return 0;
  const seen = new Set();
  let sum = 0;
  for (const w of ws) {
    const key = termKey(w);
    if (!key || key.length < 3 || isStop(key) || seen.has(key)) continue;
    seen.add(key);
    sum += (terms.get(key)?.count || 0);
  }
  return sum / Math.sqrt(ws.length);
}

function clip(text, max = 230) {
  const t = String(text).trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).trim() + '…';
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** أهم المصطلحات كنص أصلي للعرض. */
function topKeywords(terms, n = 8) {
  return [...terms.entries()]
    .filter(([key, e]) => e.count >= 2 && key.length >= 4)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, n)
    .map(([, e]) => displayOf(e))
    .filter(Boolean);
}

/** نفضّي المصطلح من الجملة ونرجّع الجملة الناقصة والإجابة الأصلية. */
function blankTerm(sentence, targetKey) {
  const tokens = sentence.match(/[\p{L}\p{N}]+/gu) || [];
  const hits = tokens.filter(t => termKey(t) === targetKey && t.length >= 3);
  if (hits.length !== 1) return null; // لو متكرر أكتر من مرة، السؤال يبقى غامض
  const token = hits[0];
  const idx = sentence.indexOf(token);
  if (idx === -1) return null;
  const blank = 'ـ'.repeat(Math.min(Math.max(token.length, 4), 12));
  return {
    blanked: sentence.slice(0, idx) + '(' + blank + ')' + sentence.slice(idx + token.length),
    answer: token,
  };
}

function buildQuestions(scored, terms, keywordKeys) {
  const questions = [];
  const used = new Set();
  const pool = scored.filter(({ s }) => { const n = words(s).length; return n >= 8 && n <= 42; }).slice(0, 16);

  for (const { s } of pool) {
    if (questions.length >= 5) break;
    const present = new Set(words(s).map(termKey));
    const candidates = [...present]
      .filter(k => k.length >= 4 && !isStop(k) && (terms.get(k)?.count || 0) >= 2)
      .sort((a, b) => (terms.get(b)?.count || 0) - (terms.get(a)?.count || 0));
    const target = candidates.find(k => keywordKeys.includes(k) && !used.has(k)) || candidates.find(k => !used.has(k));
    if (!target) continue;
    const blank = blankTerm(s, target);
    if (!blank) continue;

    // نفضّل بدائل من نفس نوع الكلمة: لو الإجابة معرّفة بـ«ال» يبقى البدائل كمان،
    // ولو الإجابة فعل يبقى البدائل أفعال — ده بيخلي الاختيارات مربكة بجد.
    const answerSurface = displayOf(terms.get(target));
    const wantDefinite = /^ال/.test(answerSurface);
    const sameKind = (k) => /^ال/.test(displayOf(terms.get(k))) === wantDefinite;
    const distractorKeys = keywordKeys
      .filter(k => k !== target && !present.has(k))
      .sort((a, b) => {
        const kindDiff = Number(sameKind(b)) - Number(sameKind(a));
        if (kindDiff) return -kindDiff;
        return Math.abs(a.length - target.length) - Math.abs(b.length - target.length);
      })
      .slice(0, 6);
    if (distractorKeys.length < 3) continue;
    const distractors = shuffle(distractorKeys).slice(0, 3).map(k => displayOf(terms.get(k))).filter(Boolean);
    if (distractors.length < 3) continue;

    const choices = shuffle([blank.answer, ...distractors]);
    used.add(target);
    questions.push({
      q: 'كمّل الفراغ: ' + blank.blanked,
      choices,
      answer: choices.indexOf(blank.answer),
      explain: 'الجملة الأصلية: ' + clip(s, 260),
    });
  }
  return questions;
}

const DEF_PATTERN = /^(.{4,80}?)\s+(هو|هي|هما|يعني|عبارة عن|تعريفه|تعريفها)\s*[:،]?\s+(.{15,})$/;
const CAUSAL = /(لأن|لان|بسبب|نتيجة|نتيجه|حتى|لكي|كى|كي)/;

function buildShortQuestions(scored) {
  const out = [];
  for (const { s } of scored) {
    if (out.length >= 3) break;
    const m = s.match(DEF_PATTERN);
    if (m && m[1].length >= 4 && !out.some(x => x.q.startsWith('ما المقصود'))) {
      out.push({
        q: 'ما المقصود بـ «' + clip(m[1].replace(/[،.]$/, ''), 70) + '»؟',
        answer: clip(s, 300),
      });
    } else if (CAUSAL.test(s)) {
      out.push({ q: 'علّل: ' + clip(s.replace(/[.]$/, ''), 90), answer: clip(s, 300) });
    } else {
      out.push({ q: 'اشرح في جملتين: ' + clip(s.replace(/[.]$/, ''), 90), answer: clip(s, 300) });
    }
  }
  if (!out.length) {
    out.push({ q: 'لخّص الدرس في ثلاث جمل من كلامك.', answer: 'استخدم الملخص اللي فوق كمرجع، وحاول تقوله من غير ما تبص.' });
  }
  return out;
}

function buildPlan(sents, keywords, days) {
  const studyDays = days - 1;
  const per = Math.max(1, Math.ceil(sents.length / studyDays));
  const chunks = [];
  for (let i = 0; i < studyDays; i++) chunks.push(sents.slice(i * per, (i + 1) * per));

  const plan = [];
  const ordinals = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس'];

  chunks.forEach((chunk, i) => {
    const focus = [];
    if (i > 0) focus.push('مراجعة سريعة لملخص اليوم اللي فات (٥ دقايق)');
    if (chunk.length) {
      const first = clip(chunk[0].replace(/[.]$/, ''), 55);
      const last = clip(chunk[chunk.length - 1].replace(/[.]$/, ''), 55);
      focus.push('اقرأ الجزء من «' + first + '» لحد «' + last + '»');
    } else {
      focus.push('اقرأ الجزء المخصص من الدرس');
    }
    focus.push('لخّص الجزء في ٣ نقط بكلامك من غير ما تبص للكتاب');
    focus.push('جاوب أسئلة الفهم اللي تخص الجزء ده');
    const kw = keywords.slice(i * 2, i * 2 + 2);
    if (kw.length) focus.push('اتأكد إنك فاهم المصطلحات دي: ' + kw.join('، '));

    plan.push({
      day: i + 1,
      title: 'الجزء ' + ordinals[i],
      focus,
      minutes: chunk.length > 6 ? 35 : chunk.length > 3 ? 30 : 25,
    });
  });

  plan.push({
    day: days,
    title: 'مراجعة شاملة واختبار ذاتي',
    focus: [
      'اقرأ الملخص كله مرة واحدة بسرعة',
      'جاوب كل الأسئلة من غير ما تبص على الإجابات',
      'اشرح الدرس لحد في البيت في ٣ دقايق — لو وقفت، ارجع للنقطة دي',
      'اكتب أي حاجة لسه مش ثابتة، وخليها أول حاجة تراجعها بكرة',
    ],
    minutes: 30,
  });
  return plan;
}

/**
 * التحليل الكامل بالمحرك المحلي.
 * @param {string} text
 */
export function analyzeOffline(text) {
  const sents = splitSentences(text);
  if (!sents.length) {
    throw new Error('النص قصير جدًا أو مش مفهوم. جرّب تلصق جزء أكبر من الدرس.');
  }
  const terms = buildTerms(sents);
  const scored = sents
    .map((s, i) => ({ s, i, score: sentenceScore(s, terms) + (i < 2 ? 0.6 : 0) }))
    .sort((a, b) => b.score - a.score);

  const k = Math.max(4, Math.min(8, Math.round(sents.length * 0.45)));
  const summary = scored.slice(0, k)
    .sort((a, b) => a.i - b.i)
    .map(({ s }) => clip(s, 240));

  const keywordKeys = [...terms.entries()]
    .filter(([key, e]) => e.count >= 2 && key.length >= 4)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([key]) => key);
  const keywords = keywordKeys.map(key => displayOf(terms.get(key)));

  const questions = buildQuestions(scored, terms, keywordKeys);
  const short = buildShortQuestions(scored);

  const totalWords = words(text).length;
  const days = totalWords > 320 ? 5 : totalWords > 150 ? 4 : 3;
  const plan = buildPlan(sents, keywords, days);

  return {
    mode: 'offline',
    summary,
    keywords,
    questions,
    short,
    plan,
    stats: {
      words: totalWords,
      sentences: sents.length,
      readingMinutes: Math.max(1, Math.round(totalWords / 180)),
    },
  };
}
