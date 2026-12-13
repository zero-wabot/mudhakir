/**
 * ocr.js — قراءة نص عربي من صورة، محليًا في المتصفح باستخدام Tesseract.js.
 * كل حاجة بتشتغل على جهاز الطالب: الصورة مش بتترفع لأي سيرفر.
 */

let workerPromise = null;

async function getWorker(onProgress) {
  if (workerPromise) return workerPromise;
  workerPromise = (async () => {
    // نسخة ESM من Tesseract بتصدّر كل حاجة في default، مش named exports.
    const mod = await import('../vendor/tesseract/tesseract.esm.min.js');
    const Tesseract = mod.default || mod;
    const createWorker = Tesseract.createWorker || mod.createWorker;
    if (typeof createWorker !== 'function') throw new Error('مكتبة قراءة الصور مش محمّلة صح');
    const base = new URL('../vendor/tesseract/', import.meta.url);
    const worker = await createWorker('ara', 1, {
      workerPath: new URL('worker.min.js', base).href,
      corePath: base.href,
      langPath: base.href,
      gzip: false,
      logger: (m) => {
        if (m && m.status === 'recognizing text' && typeof onProgress === 'function') {
          onProgress(Math.round((m.progress || 0) * 100));
        }
      },
    });
    return worker;
  })();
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
