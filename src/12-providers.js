/**
 * providers.js — طبقة الموديل اللغوي.
 *
 * كل الخدمات اللي بندعمها بتتكلم نفس البروتوكول (OpenAI-compatible chat completions)،
 * فالتبديل بينهم بيبقى تغيير عنوان ومفتاح واسم موديل، مش إعادة كتابة الكود.
 * من غير مفتاح، التطبيق بيرجع للمحرك المحلي في engine.js.
 */

export const PRESETS = {
  offline: {
    label: 'بدون مفتاح — المحرك المدمج',
    base: '',
    model: '',
    note: 'شغال على طول، بدون إنترنت ولا حساب.',
  },
  groq: {
    label: 'Groq (طبقة مجانية)',
    base: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    note: 'تسجيل بإيميل، بدون كارت. خُد المفتاح من console.groq.com/keys',
  },
  openrouter: {
    label: 'OpenRouter (موديلات :free)',
    base: 'https://openrouter.ai/api/v1',
    model: '',
    note: 'موديلات مجانية بأسماء بتنتهي بـ :free — اختار واحد من «جلب المتاح».',
  },
  gemini: {
    label: 'Google AI Studio (طبقة مجانية)',
    base: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.0-flash',
    note: 'مفتاح من aistudio.google.com/apikey',
  },
  cerebras: {
    label: 'Cerebras (طبقة مجانية)',
    base: 'https://api.cerebras.ai/v1',
    model: 'llama3.1-8b',
    note: 'تسجيل بإيميل، بدون كارت.',
  },
  ollama: {
    label: 'Ollama على جهازك',
    base: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    note: 'بدون مفتاح ولا إنترنت. شغّل Ollama بـ OLLAMA_ORIGINS=*',
  },
  custom: {
    label: 'خدمة تانية متوافقة مع OpenAI',
    base: '',
    model: '',
    note: 'أي خدمة بتقبل POST /chat/completions',
  },
};

const STORAGE_KEY = 'mudhakir.settings.v1';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { provider: 'offline', base: '', model: '', key: '', ...JSON.parse(raw) };
  } catch (e) { /* التخزين مقفول — بنكمل بالإعدادات الافتراضية */ }
  return { provider: 'offline', base: '', model: '', key: '' };
}

export function saveSettings(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { /* متجاهل */ }
}

export function isLLMReady(s) {
  return !!(s && s.provider !== 'offline' && s.base && s.model && (s.key || s.provider === 'ollama'));
}

function joinUrl(base, path) {
  return base.replace(/\/+$/, '') + path;
}

function headers(s) {
  const h = { 'Content-Type': 'application/json' };
  if (s.key) h.Authorization = 'Bearer ' + s.key;
  if (/openrouter\.ai/.test(s.base)) {
    h['HTTP-Referer'] = location.origin;
    h['X-Title'] = 'Mudhakir';
  }
  return h;
}

/** قائمة الموديلات المتاحة على الخدمة (لو بتدعم /models). */
export async function listModels(s) {
  const res = await fetch(joinUrl(s.base, '/models'), { headers: headers(s) });
  if (!res.ok) throw new Error('الخدمة رجّعت ' + res.status + ' عند طلب الموديلات');
  const data = await res.json();
  const arr = Array.isArray(data) ? data : (data.data || []);
  return arr.map(m => m.id || m.name).filter(Boolean).sort();
}

const SCHEMA_PROMPT = `رجّع JSON فقط، من غير أي كلام قبله أو بعده، بالشكل ده بالحرف:
{
  "summary": ["٥ إلى ٨ نقط تلخيص، كل نقطة جملة قصيرة"],
  "keywords": ["٨ مصطلحات مهمة من الدرس"],
  "questions": [
    {"q": "سؤال اختيار من متعدد بالعربي", "choices": ["اختيار ١", "اختيار ٢", "اختيار ٣", "اختيار ٤"], "answer": 0, "explain": "ليه الإجابة دي صح، في جملة"}
  ],
  "short": [{"q": "سؤال مقالي قصير", "answer": "الإجابة النموذجية في ٢-٣ جمل"}],
  "plan": [{"day": 1, "title": "عنوان اليوم", "focus": ["مهمة", "مهمة", "مهمة"], "minutes": 25}]
}
قواعد:
- من ٥ لـ ٨ أسئلة اختيار من متعدد، و"answer" رقم الاختيار الصح (يبدأ من ٠).
- الاختيارات الغلط لازم تكون قريبة من الصح ومربكة، مش سخيفة.
- من ٣ لـ ٥ أيام مراجعة، وكل يوم فيه مراجعة لليوم اللي قبله.
- كل حاجة بالعربي الفصيح البسيط اللي يفهمه طالب ثانوي.`;

function buildMessages(text) {
  return [
    {
      role: 'system',
      content: 'أنت مساعد دراسي مصري متخصص في مناهج الثانوية العامة. بتاخد نص درس وترجّعه ملخص وأسئلة وخطة مراجعة في صورة JSON صحيح فقط. مفيش أي كلام خارج الـ JSON.',
    },
    {
      role: 'user',
      content: 'ده نص الدرس:\n"""\n' + text.slice(0, 7000) + '\n"""\n\n' + SCHEMA_PROMPT,
    },
  ];
}

async function post(s, body, signal) {
  return fetch(joinUrl(s.base, '/chat/completions'), {
    method: 'POST',
    headers: headers(s),
    body: JSON.stringify(body),
    signal,
  });
}

/** استدعاء الموديل وإرجاع نص الرد. */
export async function callLLM(settings, text) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  const body = {
    model: settings.model,
    messages: buildMessages(text),
    temperature: 0.4,
    max_tokens: 2000,
  };
  try {
    let res = await post(settings, { ...body, response_format: { type: 'json_object' } }, ctrl.signal);
    if (!res.ok && (res.status === 400 || res.status === 422)) {
      // بعض الخدمات مش بتدعم response_format — بنعيد من غيره
      res = await post(settings, body, ctrl.signal);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const err = new Error('الخدمة رجّعت ' + res.status + (detail ? ' — ' + detail.slice(0, 180) : ''));
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('رد فارغ من الخدمة');
    return content;
  } finally {
    clearTimeout(timer);
  }
}

function extractJson(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try { return JSON.parse(s.slice(start, end + 1)); } catch (e) { return null; }
}

const arr = v => (Array.isArray(v) ? v : []);
const str = v => (typeof v === 'string' ? v.trim() : '');

/** تنضيف وتحقق من رد الموديل قبل ما نعرضه. */
export function normalizeLLMResult(raw, stats) {
  const obj = extractJson(raw);
  if (!obj) throw new Error('رد الموديل مش JSON صالح');

  const summary = arr(obj.summary).map(str).filter(Boolean).slice(0, 10);
  const keywords = arr(obj.keywords).map(str).filter(Boolean).slice(0, 10);
  const questions = arr(obj.questions).map(q => {
    const choices = arr(q?.choices).map(str).filter(Boolean).slice(0, 4);
    let answer = Number(q?.answer);
    if (!Number.isInteger(answer) || answer < 0 || answer >= choices.length) answer = 0;
    return { q: str(q?.q), choices, answer, explain: str(q?.explain) };
  }).filter(q => q.q && q.choices.length === 4);

  const short = arr(obj.short).map(x => ({ q: str(x?.q), answer: str(x?.answer) })).filter(x => x.q);
  const plan = arr(obj.plan).map((d, i) => ({
    day: Number(d?.day) || i + 1,
    title: str(d?.title) || ('اليوم ' + (i + 1)),
    focus: arr(d?.focus).map(str).filter(Boolean),
    minutes: Number(d?.minutes) || 25,
  })).filter(d => d.focus.length);

  if (!summary.length && !questions.length) throw new Error('رد الموديل ناقص');

  return { mode: 'llm', summary, keywords, questions, short, plan, stats };
}
