/**
 * ocr.js — قراءة نص عربي من صورة، محليًا في المتصفح باستخدام Tesseract.js.
 * كل حاجة بتشتغل على جهاز الطالب: الصورة مش بتترفع لأي سيرفر.
 *
 * ملف الـ wasm core كبير (٣.٩ ميجا). بنتأكد الأول إن النسخة المحلية موجودة
 * وبالحجم الصح، ولو ناقصة أو تالفة بنستخدم نسخة مطابقة بالبايت من الـ CDN.
 */

const CDN_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js';
const CORE_FILE = 'tesseract-core-simd-lstm.wasm.js';

let workerPromise = null;

/** بنختار مصدر الـ core: المحلي لو سليم، وإلا الـ CDN. */
async function pickCore(base) {
  try {
    const res = await fetch(new URL(CORE_FILE, base).href, { method: 'HEAD' });
    const len = Number(res.headers.get('content-length') || 0);
    if (res.ok && len > 500000) return new URL(CORE_FILE, base).href;
  } catch (e) { /* الشبكة مش متاحة للفحص — بنكمل بالـ CDN */ }
  return CDN_CORE;
}

async function spawn(createWorker, corePath, onProgress, base) {
  return createWorker('ara', 1, {
    workerPath: new URL('worker.min.js', base).href,
    corePath,
    langPath: base.href,
    gzip: false,
    logger: (m) => {
      if (m && m.status === 'recognizing text' && typeof onProgress === 'function') {
        onProgress(Math.round((m.progress || 0) * 100));
      }
    },
  });
}

async function getWorker(onProgress) {
  if (workerPromise) return workerPromise;
  workerPromise = (async () => {
    // نسخة ESM من Tesseract بتصدّر كل حاجة في default، مش named exports.
    const mod = await import('../vendor/tesseract/tesseract.esm.min.js');
    const Tesseract = mod.default || mod;
    const createWorker = Tesseract.createWorker || mod.createWorker;
    if (typeof createWorker !== 'function') throw new Error('مكتبة قراءة الصور مش محمّلة صح');
    const base = new URL('../vendor/tesseract/', import.meta.url);
    const core = await pickCore(base);
    return spawn(createWorker, core, onProgress, base);
  })();
  workerPromise.catch(() => { workerPromise = null; });
  return workerPromise;
}

/**
 * @param {File} file
 * @param {(pct:number)=>void} onProgress
 * @returns {Promise<string>} النص المستخرج
 */
export async function extractText(file, onProgress) {
  const worker = await getWorker(onProgress);
  const buf = await file.arrayBuffer();
  const { data } = await worker.recognize(buf);
  return (data?.text || '').replace(/\n{3,}/g, '\n\n').trim();
}
