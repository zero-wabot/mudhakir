import { analyzeOffline } from './engine.js';
import {
  PRESETS, loadSettings, saveSettings, isLLMReady,
  listModels, callLLM, normalizeLLMResult,
} from './providers.js';
import { SAMPLE_LESSON } from './sample.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

let settings = loadSettings();
let lastResult = null;
let busy = false;
const answered = new Map();

/* ------------------------------- الإعدادات ------------------------------- */

function engineLabel() {
  if (!isLLMReady(settings)) return { text: 'محرك مدمج', cls: 'badge badge-ghost' };
  return { text: 'موديل لغوي: ' + settings.model.split('/').pop(), cls: 'badge badge-live' };
}

function refreshBadge() {
  const b = $('engine-badge');
  const { text, cls } = engineLabel();
  b.textContent = text;
  b.className = cls;
  $('honesty-text').textContent = isLLMReady(settings)
    ? 'التطبيق بيستخدم الموديل اللي إنت اخترته بمفتاحك، والباقي كله بيشتغل في المتصفح. لو الخدمة وقعت أو رفضت الطلب، بنرجع تلقائيًا للمحرك المدمج عشان الصفحة متقفش.'
    : 'النسخة الحالية بتشتغل بمحرك تحليل محلي على جهازك — مفيش سيرفر ولا مفتاح. بيطلّع ملخص استخلاصي وأسئلة من نفس النص، مش فهم عميق زي الموديلات اللغوية. لو حبيت جودة أعلى، ضيف مفتاح مجاني من الإعدادات.';
}

/* --------------------------------- التابات -------------------------------- */

function showTab(which) {
  const isText = which === 'text';
  $('tab-text').classList.toggle('is-active', isText);
  $('tab-photo').classList.toggle('is-active', !isText);
  $('tab-text').setAttribute('aria-selected', String(isText));
  $('tab-photo').setAttribute('aria-selected', String(!isText));
  $('panel-text').hidden = !isText;
  $('panel-photo').hidden = isText;
}

/* --------------------------------- الإدخال -------------------------------- */

function updateCharCount() {
  const n = $('lesson-text').value.trim().length;
  $('char-count').textContent = n.toLocaleString('ar-EG') + ' حرف';
  const enough = n >= 120;
  $('analyze').disabled = !enough || busy;
  $('analyze-hint').textContent = enough ? 'جاهز للتحليل' : 'محتاج نص الدرس الأول (١٢٠ حرف على الأقل)';
}

function setStatus(msg) {
  if (!msg) { $('status-bar').hidden = true; return; }
  $('status-text').textContent = msg;
  $('status-bar').hidden = false;
}

/* --------------------------------- الصورة --------------------------------- */

async function handlePhoto(file) {
  if (!file) return;
  const box = $('ocr-box');
  const img = $('ocr-preview');
  img.src = URL.createObjectURL(file);
  box.hidden = false;
  $('ocr-status').textContent = 'بنقرا الصورة…';
  $('ocr-progress').value = 0;
  $('ocr-to-text').hidden = true;
  try {
    const { extractText } = await import('./ocr.js');
    const text = await extractText(file, (pct) => { $('ocr-progress').value = pct; });
    if (!text || text.replace(/\s/g, '').length < 40) {
      throw new Error('مقدرتش أقرا نص واضح. جرّب صورة أوضح أو ضوء أحسن، أو الصق النص بنفسك.');
    }
    $('lesson-text').value = text;
    updateCharCount();
    $('ocr-progress').value = 100;
    $('ocr-status').textContent = 'اتقرأ ' + text.split(/\s+/).length.toLocaleString('ar-EG') + ' كلمة. راجع النص قبل التحليل.';
    $('ocr-to-text').hidden = false;
  } catch (err) {
    $('ocr-status').textContent = 'مشكلة في القراءة: ' + (err?.message || 'خطأ غير معروف');
    $('ocr-progress').value = 0;
  }
}

/* --------------------------------- التحليل -------------------------------- */

async function analyze() {
  const text = $('lesson-text').value.trim();
  if (text.length < 120 || busy) return;
  busy = true;
  $('analyze').disabled = true;
  answered.clear();
  const stats = {
    words: (text.match(/[\p{L}\p{N}]+/gu) || []).length,
    sentences: 0,
    readingMinutes: 0,
  };

  let result = null;
  let notice = '';

  if (isLLMReady(settings)) {
    setStatus('بنبعت الدرس للموديل… (ممكن ياخد لحد ٣٠ ثانية)');
    try {
      const raw = await callLLM(settings, text);
      result = normalizeLLMResult(raw, stats);
    } catch (err) {
      notice = 'الموديل ما رجّعش نتيجة (' + (err?.message || 'خطأ') + '). اتحوّلنا للمحرك المدمج عشان تكمّل.';
    }
  } else {
    setStatus('بنحلل الدرس محليًا…');
    await new Promise(r => setTimeout(r, 220));
  }

  if (!result) {
    try {
      result = analyzeOffline(text);
    } catch (err) {
      setStatus('');
      busy = false;
      updateCharCount();
      $('analyze-hint').textContent = err.message;
      return;
    }
  }

  result.stats = { ...stats, ...(result.stats || {}) };
  lastResult = result;
  render(result, notice);
  setStatus('');
  busy = false;
  updateCharCount();
  $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* --------------------------------- العرض --------------------------------- */

function render(result, notice) {
  $('results').hidden = false;

  const meta = $('result-meta');
  meta.textContent = '';
  const chips = [
    result.mode === 'llm' ? 'موديل لغوي' : 'محرك مدمج',
    (result.stats.words || 0).toLocaleString('ar-EG') + ' كلمة',
    'قراءة ≈ ' + (result.stats.readingMinutes || 1) + ' دقيقة',
  ];
  chips.forEach(c => meta.appendChild(el('span', 'badge ' + (c === 'موديل لغوي' ? 'badge-live' : 'badge-ghost'), c)));

  const oldNotice = document.getElementById('fallback-notice');
  if (oldNotice) oldNotice.remove();
  if (notice) {
    const n = el('p', 'badge badge-amber', notice);
    n.id = 'fallback-notice';
    n.style.cssText = 'display:block;padding:10px 14px;border-radius:12px;margin:0 0 14px;white-space:normal;line-height:1.6';
    $('results').insertBefore(n, $('results').children[1]);
  }

  // الملخص
  const sl = $('summary-list');
  sl.textContent = '';
  (result.summary || []).forEach(s => sl.appendChild(el('li', '', s)));

  const kw = $('keywords');
  kw.textContent = '';
  (result.keywords || []).forEach(k => kw.appendChild(el('span', '', k)));

  // الأسئلة
  const qWrap = $('questions');
  qWrap.textContent = '';
  const letters = ['أ', 'ب', 'ج', 'د'];
  (result.questions || []).forEach((q, qi) => {
    const card = el('div', 'q');
    card.appendChild(el('div', 'q-text', (qi + 1) + '. ' + q.q));
    const choices = el('div', 'choices');
    q.choices.forEach((choice, ci) => {
      const btn = el('button', 'choice');
      btn.type = 'button';
      btn.appendChild(el('span', 'mark', letters[ci] || String(ci + 1)));
      btn.appendChild(el('span', '', choice));
      btn.addEventListener('click', () => {
        if (answered.has(qi)) return;
        answered.set(qi, ci === q.answer);
        [...choices.children].forEach((c, k) => {
          c.disabled = true;
          if (k === q.answer) { c.classList.add('is-correct'); c.querySelector('.mark').textContent = '✓'; }
          if (k === ci && ci !== q.answer) { c.classList.add('is-wrong'); c.querySelector('.mark').textContent = '✕'; }
        });
        if (q.explain) explain.hidden = false;
        updateScore(result);
      });
      choices.appendChild(btn);
    });
    card.appendChild(choices);
    const explain = el('div', 'explain', q.explain || '');
    explain.hidden = true;
    card.appendChild(explain);
    qWrap.appendChild(card);
  });
  if (!(result.questions || []).length) {
    qWrap.appendChild(el('p', 'hint', 'الدرس ده قصير جدًا على توليد أسئلة اختيار من متعدد. جرّب نص أطول.'));
  }

  // الأسئلة المقالية
  const sq = $('short-questions');
  sq.textContent = '';
  (result.short || []).forEach((item) => {
    const box = el('div', 'short-q');
    box.appendChild(el('div', 'q-text', item.q));
    const ans = el('div', 'answer', item.answer);
    const btn = el('button', 'reveal', 'اعرض الإجابة النموذجية');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      box.classList.toggle('is-open');
      btn.textContent = box.classList.contains('is-open') ? 'اخفِ الإجابة' : 'اعرض الإجابة النموذجية';
    });
    box.appendChild(btn);
    box.appendChild(ans);
    sq.appendChild(box);
  });

  // الخطة
  const plan = $('plan');
  plan.textContent = '';
  (result.plan || []).forEach((day) => {
    const d = el('div', 'day');
    const head = el('div', 'day-head');
    head.appendChild(el('div', 'day-num', String(day.day)));
    head.appendChild(el('div', 'day-title', day.title));
    head.appendChild(el('div', 'day-min', day.minutes + ' دقيقة'));
    d.appendChild(head);
    const ul = el('ul');
    day.focus.forEach((f, i) => {
      const li = el('li');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = 'd' + day.day + 't' + i;
      cb.addEventListener('change', () => li.classList.toggle('done', cb.checked));
      const label = document.createElement('label');
      label.htmlFor = cb.id;
      label.appendChild(el('span', '', f));
      li.appendChild(cb);
      li.appendChild(label);
      ul.appendChild(li);
    });
    d.appendChild(ul);
    plan.appendChild(d);
  });

  updateScore(result);
}

function updateScore(result) {
  const chip = $('score-chip');
  const total = (result.questions || []).length;
  if (!total) { chip.hidden = true; return; }
  const correct = [...answered.values()].filter(Boolean).length;
  chip.hidden = false;
  chip.textContent = 'جاوبت ' + answered.size + ' من ' + total + ' — صح ' + correct;
}

/* ------------------------------ أدوات النتيجة ----------------------------- */

function resultsAsText(r) {
  const lines = [];
  lines.push('مُذاكِر — نتيجة الدرس');
  lines.push('==================');
  lines.push('');
  lines.push('١. الملخص');
  (r.summary || []).forEach((s, i) => lines.push('  ' + (i + 1) + '. ' + s));
  if ((r.keywords || []).length) lines.push('  مصطلحات: ' + r.keywords.join('، '));
  lines.push('');
  lines.push('٢. أسئلة الفهم');
  (r.questions || []).forEach((q, i) => {
    lines.push('  ' + (i + 1) + ') ' + q.q);
    q.choices.forEach((c, k) => lines.push('      ' + 'أبجد'[k] + ') ' + c));
    lines.push('      الإجابة: ' + 'أبجد'[q.answer] + (q.explain ? ' — ' + q.explain : ''));
  });
  (r.short || []).forEach((q, i) => {
    lines.push('  ' + (i + 1) + ') ' + q.q);
    lines.push('      ' + q.answer);
  });
  lines.push('');
  lines.push('٣. خطة المراجعة');
  (r.plan || []).forEach((d) => {
    lines.push('  اليوم ' + d.day + ' — ' + d.title + ' (' + d.minutes + ' دقيقة)');
    d.focus.forEach(f => lines.push('    - ' + f));
  });
  return lines.join('\n');
}

/* -------------------------------- الحوارات ------------------------------- */

function openSettings() {
  const sel = $('provider');
  sel.textContent = '';
  Object.entries(PRESETS).forEach(([key, p]) => {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = p.label;
    sel.appendChild(opt);
  });
  sel.value = settings.provider || 'offline';
  $('base-url').value = settings.base || PRESETS[settings.provider]?.base || '';
  $('model-name').value = settings.model || '';
  $('api-key').value = settings.key || '';
  $('model-pick').hidden = true;
  $('conn-status').textContent = '';
  syncProviderFields();
  $('settings-dialog').showModal();
}

function syncProviderFields() {
  const key = $('provider').value;
  const p = PRESETS[key];
  const isOffline = key === 'offline';
  $('llm-fields').hidden = isOffline;
  if (!isOffline) {
    if (p.base && !$('base-url').value) $('base-url').value = p.base;
    if (p.model && !$('model-name').value) $('model-name').value = p.model;
    if (p.base && $('base-url').dataset.preset !== key) {
      $('base-url').value = p.base;
      if (p.model) $('model-name').value = p.model;
    }
  }
  $('base-url').dataset.preset = key;
}

function currentSettingsFromForm() {
  return {
    provider: $('provider').value,
    base: $('base-url').value.trim(),
    model: $('model-name').value.trim(),
    key: $('api-key').value.trim(),
  };
}

async function testConnection() {
  const s = currentSettingsFromForm();
  if (!s.base) { $('conn-status').textContent = 'محتاج عنوان الخدمة الأول'; return; }
  $('conn-status').textContent = 'بنجرب…';
  try {
    const models = await listModels(s);
    $('conn-status').textContent = 'تمام — الخدمة ردّت بـ ' + models.length + ' موديل.';
  } catch (err) {
    $('conn-status').textContent = 'فشل: ' + (err?.message || 'مش قادر أوصل للخدمة');
  }
}

async function fetchModels() {
  const s = currentSettingsFromForm();
  if (!s.base) { $('conn-status').textContent = 'محتاج عنوان الخدمة الأول'; return; }
  $('conn-status').textContent = 'بنجيب الموديلات…';
  try {
    const models = await listModels(s);
    const pick = $('model-pick');
    pick.textContent = '';
    models.forEach(m => {
      const o = document.createElement('option');
      o.value = m; o.textContent = m;
      pick.appendChild(o);
    });
    pick.hidden = false;
    $('conn-status').textContent = models.length + ' موديل متاح — اختار واحد من القائمة.';
  } catch (err) {
    $('conn-status').textContent = 'فشل: ' + (err?.message || 'مش قادر أجيب الموديلات');
  }
}

/* --------------------------------- التشغيل -------------------------------- */

function boot() {
  refreshBadge();
  updateCharCount();

  $('tab-text').addEventListener('click', () => showTab('text'));
  $('tab-photo').addEventListener('click', () => showTab('photo'));
  $('lesson-text').addEventListener('input', updateCharCount);
  $('load-sample').addEventListener('click', () => {
    $('lesson-text').value = SAMPLE_LESSON;
    updateCharCount();
    showTab('text');
  });
  $('analyze').addEventListener('click', analyze);

  const dz = $('dropzone');
  $('photo-input').addEventListener('change', (e) => handlePhoto(e.target.files?.[0]));
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, (e) => {
    e.preventDefault(); dz.classList.add('is-over');
  }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, (e) => {
    e.preventDefault(); dz.classList.remove('is-over');
  }));
  dz.addEventListener('drop', (e) => handlePhoto(e.dataTransfer?.files?.[0]));
  $('ocr-to-text').addEventListener('click', () => showTab('text'));
  $('use-sample-photo').addEventListener('click', async () => {
    try {
      const res = await fetch('samples/lesson-photo.png');
      if (!res.ok) throw new Error('مش لاقي الصورة التجريبية');
      const blob = await res.blob();
      await handlePhoto(new File([blob], 'lesson-photo.png', { type: 'image/png' }));
    } catch (err) {
      $('ocr-status').textContent = 'مشكلة: ' + (err?.message || 'مش قادر أجيب الصورة');
      $('ocr-box').hidden = false;
    }
  });

  $('copy-results').addEventListener('click', async () => {
    if (!lastResult) return;
    const btn = $('copy-results');
    try {
      await navigator.clipboard.writeText(resultsAsText(lastResult));
      btn.textContent = 'اتنسخت ✓';
      setTimeout(() => { btn.textContent = 'انسخ النتيجة'; }, 1800);
    } catch (e) {
      btn.textContent = 'المتصفح رفض النسخ';
      setTimeout(() => { btn.textContent = 'انسخ النتيجة'; }, 2200);
    }
  });
  $('print-results').addEventListener('click', () => window.print());

  $('open-settings').addEventListener('click', openSettings);
  $('close-settings').addEventListener('click', () => $('settings-dialog').close());
  $('provider').addEventListener('change', () => {
    $('base-url').value = '';
    $('model-name').value = '';
    $('model-pick').hidden = true;
    syncProviderFields();
  });
  $('model-pick').addEventListener('change', () => { $('model-name').value = $('model-pick').value; });
  $('fetch-models').addEventListener('click', fetchModels);
  $('test-conn').addEventListener('click', testConnection);
  $('save-settings').addEventListener('click', () => {
    settings = currentSettingsFromForm();
    if (settings.provider === 'offline') settings = { provider: 'offline', base: '', model: '', key: '' };
    saveSettings(settings);
    refreshBadge();
    $('settings-dialog').close();
  });

  // تثبيت التطبيق على الشاشة الرئيسية (PWA)
  const installBtn = $('install-btn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__installPrompt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', async () => {
    const p = window.__installPrompt;
    if (!p) return;
    p.prompt();
    try { await p.userChoice; } catch (e) { /* المستخدم قفل النافذة */ }
    window.__installPrompt = null;
    installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; });

  // خدمة العمل بدون إنترنت
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* مش مشكلة، التطبيق بيشتغل عادي */ });
    });
  }

  $('open-about').addEventListener('click', () => $('about-dialog').showModal());
  $('close-about').addEventListener('click', () => $('about-dialog').close());
}

boot();

// ?demo=1 يشغّل درس تجريبي على طول — مفيد للعرض وللينك اللي بيتشارك.
if (new URLSearchParams(location.search).get('demo')) {
  $('lesson-text').value = SAMPLE_LESSON;
  updateCharCount();
  analyze();
}
