/* مقصّ PDF — منطق التطبيق (JavaScript عادي بدون بناء) */
(() => {
  'use strict';

  const { PDFDocument } = window.PDFLib;
  const pdfjsLib = window.pdfjsLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- الحالة ---------- */
  const state = {
    file: null,
    bytes: null,
    pdfjsDoc: null,
    numPages: 0,
    keep: new Set(),
    cuts: new Set(), // p = قص بعد الصفحة p
    mode: 'extract',
    compress: true,
    level: 50,
    busy: false,
    urls: [],
  };

  /* ---------- اللغة / i18n ---------- */
  const I18N = {
    en: {
      tagline: "The architect's desk for cutting and compressing PDFs",
      zip: 'Download project (ZIP)', zipTitle: 'Download the full project source as a ZIP',
      dropTitle: 'Drag & drop a PDF here', dropSub: 'or click to choose a file from your device',
      dropSmall: 'Everything runs inside your browser. Your file is never uploaded.',
      another: 'Another file', selAll: 'Select all', selNone: 'Select none', invert: 'Invert', clearCuts: 'Clear cuts',
      rangeLabel: 'Page range', rangePh: 'e.g. 1-3, 5, 8-10', apply: 'Apply',
      hint: 'Click a page to keep or remove it. Click ✂ between two pages to place a cut line and split the file.',
      outMode: 'Output', single: 'Single file', split: 'Split at cuts',
      modeExtract: 'Extracts the selected pages into one file.',
      modeSplit: 'Splits the file at the ✂ cut lines and downloads the parts as a ZIP.',
      compress: 'Compression', lvlLight: 'Light', lvlBal: 'Balanced', lvlHigh: 'Extreme',
      orig: 'Original size', est: 'Estimated after', estNote: 'Estimate is approximate; the real size shows after processing.',
      run: 'Cut & compress', ready: '✂ Ready to download', dlAll: 'Download all (ZIP)', download: 'Download',
      foot: 'Built with pdf-lib, pdf.js and JSZip — everything runs in the browser.',
      lightName: 'Light', balName: 'Balanced', highName: 'Extreme',
      lightNote: 'Rebuilds the file more cleanly and keeps text and quality as they are. Usually a small saving.',
      balNote: 'A balance of size and clarity. Pages become images, so text is no longer selectable or searchable.',
      highNote: 'Smallest possible size. Pages become low-resolution images: text is no longer selectable and clarity drops.',
      errNotPdf: 'The selected file is not a PDF.',
      errPass: 'This file is password protected. Remove the protection and try again.',
      errRead: "Couldn't read the file. It may be corrupted.",
      pagesCount: (n) => `${n} ${n === 1 ? 'page' : 'pages'}`,
      noSel: 'No pages selected.',
      summary: (k, rm, np) => `${k} ${k === 1 ? 'page' : 'pages'} kept${rm ? ` (${rm} removed)` : ''}<br>Output: ${np} ${np === 1 ? 'file' : 'files'}`,
      pAnalyze: 'Analyzing pages...', pPrep: 'Preparing cut and compression...', pDone: 'Ready to download',
      runErr: 'Something went wrong while processing: ', unknown: 'unknown',
      resPages: 'pages', resKept: 'File is already light; pages kept as they are because compressing would make it bigger',
      resSmaller: (p) => `about ${p}% smaller`,
      badRange: (n) => `Invalid range. Use numbers from 1 to ${n}.`,
      cutAfter: (n) => `Cut after page ${n}`,
      zipOk: 'Project package downloaded', zipLibs: 'Package downloaded. Libraries come with: npm run setup',
      zipFail: "Couldn't build the ZIP: ", zipNoEmbed: 'Project files are not embedded. Run: npm run embed',
      docTitle: 'P-CUTER — Split & compress PDFs in your browser',
    },
    ar: {
      tagline: 'طاولة المهندس لقص الملفات وضغطها',
      zip: 'تحميل حزمة المشروع (ZIP)', zipTitle: 'يحمّل كود المشروع كامل كملف ZIP',
      dropTitle: 'اسحب ملف PDF وأفلته هنا', dropSub: 'أو اضغط لاختيار ملف من جهازك',
      dropSmall: 'كل المعالجة تصير داخل متصفحك، والملف ما ينرفع لأي سيرفر.',
      another: 'ملف آخر', selAll: 'تحديد الكل', selNone: 'إلغاء التحديد', invert: 'عكس التحديد', clearCuts: 'مسح القصّات',
      rangeLabel: 'نطاق الصفحات', rangePh: 'مثال: 1-3, 5, 8-10', apply: 'تطبيق',
      hint: 'اضغط على الصفحة عشان تحتفظ فيها أو تشيلها. واضغط على ✂ بين صفحتين لوضع خط قص وتقسيم الملف.',
      outMode: 'طريقة الإخراج', single: 'ملف واحد', split: 'تقسيم عند القصّات',
      modeExtract: 'يستخرج الصفحات المحددة في ملف واحد.',
      modeSplit: 'يقسم الملف إلى أجزاء عند خطوط القص ✂، ويحمّلها في ZIP.',
      compress: 'الضغط', lvlLight: 'خفيف', lvlBal: 'متوازن', lvlHigh: 'ضغط عالي جداً',
      orig: 'الحجم الأصلي', est: 'التقدير بعد المعالجة', estNote: 'التقدير تقريبي، والحجم الفعلي يظهر بعد المعالجة.',
      run: 'قص وضغط', ready: '✂ جاهز للتحميل', dlAll: 'تحميل الكل (ZIP)', download: 'تحميل',
      foot: 'مبني بـ pdf-lib و pdf.js و JSZip — كل شي يشتغل في المتصفح.',
      lightName: 'خفيف', balName: 'متوازن', highName: 'ضغط عالي جداً',
      lightNote: 'يعيد بناء الملف بشكل أنظف مع الحفاظ على النص والجودة كما هي. توفير بسيط غالباً.',
      balNote: 'توازن بين الحجم والوضوح. الصفحات تتحول لصور، فالنص ما يعود قابل للتحديد أو البحث.',
      highNote: 'أصغر حجم ممكن. الصفحات تتحول لصور منخفضة الدقة، فالنص ما يعود قابل للتحديد والوضوح ينخفض.',
      errNotPdf: 'الملف المختار ليس PDF.',
      errPass: 'الملف محمي بكلمة مرور. فك الحماية أولاً ثم حاول مرة ثانية.',
      errRead: 'تعذّر قراءة الملف، ممكن يكون تالف.',
      pagesCount: (n) => `${n} صفحة`,
      noSel: 'ما حددت أي صفحة.',
      summary: (k, rm, np) => `${k} صفحة محتفظ فيها${rm ? ` (${rm} محذوفة)` : ''}<br>الناتج: ${np} ${np === 1 ? 'ملف' : 'ملفات'}`,
      pAnalyze: 'تحليل الصفحات...', pPrep: 'تجهيز القص والضغط...', pDone: 'جاهز للتحميل',
      runErr: 'صار خطأ أثناء المعالجة: ', unknown: 'غير معروف',
      resPages: 'صفحات', resKept: 'الملف أصلاً خفيف، أبقينا الصفحات كما هي لأن الضغط كان بيكبّره',
      resSmaller: (p) => `أصغر بحوالي ${p}%`,
      badRange: (n) => `النطاق غير صحيح. استخدم أرقام من 1 إلى ${n}`,
      cutAfter: (n) => `قص بعد الصفحة ${n}`,
      zipOk: 'تم تحميل حزمة المشروع', zipLibs: 'نزلت الحزمة. المكتبات تنزل بأمر npm run setup',
      zipFail: 'تعذر بناء الـ ZIP: ', zipNoEmbed: 'ملفات المشروع غير مضمّنة. شغّل: npm run embed',
      docTitle: 'P-CUTER — قص وضغط ملفات PDF داخل المتصفح',
    },
  };
  let lang = 'en';
  try { lang = localStorage.getItem('pcuter-lang') === 'ar' ? 'ar' : 'en'; } catch (e) { /* ignore */ }
  const t = (k, ...a) => {
    const v = I18N[lang][k];
    return typeof v === 'function' ? v(...a) : v;
  };

  function applyStatic() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('docTitle');
    $$('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
    $$('[data-i18n-ph]').forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
    $$('[data-i18n-title]').forEach((el) => (el.title = t(el.dataset.i18nTitle)));
    $$('.lang-btn').forEach((b) => b.classList.toggle('is-on', b.dataset.lang === lang));
    $$('.divider button').forEach((b) => {
      const n = Number(b.parentElement.dataset.after);
      b.title = b.ariaLabel = t('cutAfter', n);
    });
    $$('.results li button').forEach((b) => (b.textContent = t('download')));
  }

  function setLang(l) {
    lang = l;
    try { localStorage.setItem('pcuter-lang', l); } catch (e) { /* ignore */ }
    applyStatic();
    if (state.file) {
      $('#fileInfo').textContent = `${t('pagesCount', state.numPages)} • ${fmtSize(state.file.size)}`;
      setMode(state.mode);
      if (state.lastResults) showResults(state.lastResults, false);
    } else {
      setMode(state.mode);
    }
  }

  /* ---------- أدوات ---------- */
  const fmtSize = (b) => {
    const v = b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(2)} MB`;
    return `\u2066${v}\u2069`; // يمنع انعكاس الأرقام والوحدة داخل نص RTL
  };
  const toLatinDigits = (s) =>
    s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2600);
  }

  function download(blob, name) {
    if (window.saveAs) window.saveAs(blob, name);
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  }

  /* ---------- مستويات الضغط ---------- */
  function levelParams(v) {
    if (v < 34) return { name: t('lightName'), raster: false, ratio: 0.93, note: t('lightNote') };
    const t01 = (v - 34) / 66; // 0..1
    const high = v >= 67;
    return {
      name: high ? t('highName') : t('balName'),
      raster: true,
      scale: 1.7 - t01 * 0.9, // 1.7 → 0.8
      quality: 0.78 - t01 * 0.42, // 0.78 → 0.36
      ratio: 0.5 - t01 * 0.35,
      note: high ? t('highNote') : t('balNote'),
    };
  }

  /* ---------- حساب الأجزاء ---------- */
  function computeParts() {
    const kept = [];
    for (let i = 1; i <= state.numPages; i++) if (state.keep.has(i)) kept.push(i);
    if (!kept.length) return [];
    if (state.mode === 'extract') return [kept];
    const parts = [];
    let cur = [];
    for (let i = 1; i <= state.numPages; i++) {
      if (state.keep.has(i)) cur.push(i);
      if (state.cuts.has(i) && cur.length) {
        parts.push(cur);
        cur = [];
      }
    }
    if (cur.length) parts.push(cur);
    return parts;
  }

  /* ---------- تحميل الملف ---------- */
  async function loadFile(file) {
    const err = $('#loadError');
    err.hidden = true;
    if (!file) return;
    if (!(file.type === 'application/pdf' || /\.pdf$/i.test(file.name))) {
      err.textContent = t('errNotPdf');
      err.hidden = false;
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
      resetState();
      state.file = file;
      state.lastResults = null;
      state.bytes = bytes;
      state.pdfjsDoc = doc;
      state.numPages = doc.numPages;
      for (let i = 1; i <= doc.numPages; i++) state.keep.add(i);

      $('#fileName').textContent = file.name;
      $('#fileInfo').textContent = `${t('pagesCount', doc.numPages)} • ${fmtSize(file.size)}`;
      $('#dropSection').hidden = true;
      $('#workspace').hidden = false;
      $('#results').hidden = true;
      $('#progress').hidden = true;
      buildGrid();
      updatePanel();
    } catch (e) {
      console.error(e);
      const enc = e && /password/i.test(String(e.name + e.message));
      err.textContent = enc ? t('errPass') : t('errRead');
      err.hidden = false;
    }
  }

  function resetState() {
    state.urls.forEach((u) => URL.revokeObjectURL(u));
    state.urls = [];
    if (state.pdfjsDoc) state.pdfjsDoc.destroy();
    Object.assign(state, {
      file: null, bytes: null, pdfjsDoc: null, numPages: 0,
      keep: new Set(), cuts: new Set(), busy: false,
    });
    thumbQueue = Promise.resolve();
    thumbGen++;
  }

  /* ---------- شبكة الصفحات ---------- */
  let thumbQueue = Promise.resolve();
  let thumbGen = 0;

  function buildGrid() {
    const grid = $('#grid');
    grid.innerHTML = '';
    const gen = thumbGen;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          const n = Number(en.target.dataset.n);
          thumbQueue = thumbQueue.then(() => (gen === thumbGen ? renderThumb(n, en.target) : null)).catch(() => {});
        });
      },
      { rootMargin: '300px' }
    );

    for (let n = 1; n <= state.numPages; n++) {
      const wrap = document.createElement('div');
      wrap.className = 'page-wrap';

      const page = document.createElement('div');
      page.className = 'page';
      page.dataset.n = n;
      page.tabIndex = 0;
      page.setAttribute('role', 'checkbox');
      page.innerHTML = `
        <span class="check">✓</span>
        <div class="thumb"><span class="ph">...</span></div>
        <div class="page-num">${n}</div>`;
      page.addEventListener('click', () => togglePage(n));
      page.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); togglePage(n); }
      });
      wrap.appendChild(page);

      if (n < state.numPages) {
        const d = document.createElement('div');
        d.className = 'divider';
        d.dataset.after = n;
        d.innerHTML = `<button type="button" title="${t('cutAfter', n)}" aria-label="${t('cutAfter', n)}">✂</button>`;
        d.querySelector('button').addEventListener('click', () => toggleCut(n));
        wrap.appendChild(d);
      }
      grid.appendChild(wrap);
      io.observe(page);
    }
    refreshGrid();
  }

  async function renderThumb(n, el) {
    const page = await state.pdfjsDoc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 300 / base.width);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const holder = el.querySelector('.thumb');
    holder.innerHTML = '';
    holder.appendChild(canvas);
    page.cleanup();
  }

  function refreshGrid() {
    $$('.page').forEach((p) => {
      const on = state.keep.has(Number(p.dataset.n));
      p.classList.toggle('is-off', !on);
      p.setAttribute('aria-checked', String(on));
      p.querySelector('.check').textContent = on ? '✓' : '✕';
    });
    $$('.divider').forEach((d) => d.classList.toggle('is-cut', state.cuts.has(Number(d.dataset.after))));
  }

  function togglePage(n) {
    state.keep.has(n) ? state.keep.delete(n) : state.keep.add(n);
    refreshGrid();
    updatePanel();
  }

  function toggleCut(n) {
    state.cuts.has(n) ? state.cuts.delete(n) : state.cuts.add(n);
    if (state.cuts.size && state.mode !== 'split') setMode('split');
    refreshGrid();
    updatePanel();
  }

  function parseRange(text) {
    const out = new Set();
    const clean = toLatinDigits(text).replace(/[،؛;]/g, ',').replace(/[–—]/g, '-');
    for (const part of clean.split(',').map((s) => s.trim()).filter(Boolean)) {
      const m = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
      if (!m) return null;
      let a = Number(m[1]);
      let b = m[2] ? Number(m[2]) : a;
      if (a > b) [a, b] = [b, a];
      if (a < 1 || b > state.numPages) return null;
      for (let i = a; i <= b; i++) out.add(i);
    }
    return out.size ? out : null;
  }

  /* ---------- اللوحة الجانبية ---------- */
  function setMode(m) {
    state.mode = m;
    $$('.seg-btn').forEach((b) => {
      const on = b.dataset.mode === m;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
    $('#modeNote').textContent = m === 'extract' ? t('modeExtract') : t('modeSplit');
    updatePanel();
  }

  function estimate() {
    if (!state.numPages) return 0;
    const parts = computeParts();
    const kept = parts.reduce((s, p) => s + p.length, 0);
    const frac = kept / state.numPages;
    const lp = levelParams(state.level);
    const ratio = state.compress ? lp.ratio : 1;
    return Math.round(state.file.size * frac * ratio);
  }

  function updatePanel() {
    if (!state.file) return;
    const lp = levelParams(state.level);
    $('#levelName').textContent = lp.name;
    $('#levelPct').textContent = state.level;
    $('#levelNote').textContent = lp.note;
    $('#compressBody').style.opacity = state.compress ? 1 : 0.4;
    $('#level').disabled = !state.compress;

    const est = estimate();
    $('#sizeOrig').textContent = fmtSize(state.file.size);
    $('#sizeEst').textContent = est ? `~${fmtSize(est)}` : '—';
    $('#barEst').style.width = `${Math.max(2, Math.min(100, (est / state.file.size) * 100))}%`;

    const parts = computeParts();
    const kept = parts.reduce((s, p) => s + p.length, 0);
    const removed = state.numPages - kept;
    $('#summary').innerHTML = parts.length ? t('summary', kept, removed, parts.length) : t('noSel');
    $('#runBtn').disabled = state.busy || !parts.length;
  }

  /* ---------- المعالجة ---------- */
  function setProgress(text, pct) {
    $('#progress').hidden = false;
    $('#progressText').textContent = text;
    $('#progressPct').textContent = `${Math.round(pct)}%`;
    $('#progressBar').style.width = `${pct}%`;
  }

  async function rasterPage(pageNo, scale, quality) {
    const page = await state.pdfjsDoc.getPage(pageNo);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
    const buf = new Uint8Array(await blob.arrayBuffer());
    page.cleanup();
    canvas.width = canvas.height = 0;
    return { buf, w: base.width, h: base.height };
  }

  async function structuralPart(pages) {
    const out = await PDFDocument.create();
    const src = await PDFDocument.load(state.bytes, { updateMetadata: false });
    const copied = await out.copyPages(src, pages.map((n) => n - 1));
    copied.forEach((p) => out.addPage(p));
    return out.save({ useObjectStreams: true });
  }

  // يرجع { bytes, kept } حيث kept=true يعني أن الضغط ما صغّر الملف فاحتفظنا بالنسخة الأصلية للصفحات
  async function buildPart(pages, lp, onTick) {
    const plain = await structuralPart(pages);
    if (!(state.compress && lp.raster)) {
      pages.forEach(onTick);
      return { bytes: plain, kept: false };
    }
    const out = await PDFDocument.create();
    for (const n of pages) {
      const { buf, w, h } = await rasterPage(n, lp.scale, lp.quality);
      const img = await out.embedJpg(buf);
      const pg = out.addPage([w, h]);
      pg.drawImage(img, { x: 0, y: 0, width: w, height: h });
      onTick();
      await nextFrame();
    }
    const raster = await out.save({ useObjectStreams: true });
    return raster.length < plain.length ? { bytes: raster, kept: false } : { bytes: plain, kept: true };
  }

  async function run() {
    const parts = computeParts();
    if (!parts.length || state.busy) return;
    state.busy = true;
    updatePanel();
    $('#runError').hidden = true;
    $('#results').hidden = true;
    state.urls.forEach((u) => URL.revokeObjectURL(u));
    state.urls = [];

    try {
      setProgress(t('pAnalyze'), 3);
      await sleep(250);
      const lp = levelParams(state.level);
      const total = parts.reduce((s, p) => s + p.length, 0);
      let done = 0;
      setProgress(t('pPrep'), 8);
      await sleep(150);

      const base = state.file.name.replace(/\.pdf$/i, '');
      const results = [];
      for (let i = 0; i < parts.length; i++) {
        const { bytes, kept } = await buildPart(parts[i], lp, () => {
          done++;
          setProgress(t('pPrep'), 8 + (done / total) * 86);
        });
        const name = parts.length === 1 ? `${base}_cut.pdf` : `${base}_part${i + 1}.pdf`;
        results.push({ name, bytes, pages: parts[i], kept });
      }

      setProgress(t('pDone'), 100);
      showResults(results);
    } catch (e) {
      console.error(e);
      const m = $('#runError');
      m.textContent = t('runErr') + (e && e.message ? e.message : t('unknown'));
      m.hidden = false;
      $('#progress').hidden = true;
    } finally {
      state.busy = false;
      updatePanel();
    }
  }

  function rangeLabel(pages) {
    const r = [];
    let s = pages[0], p = pages[0];
    for (let i = 1; i <= pages.length; i++) {
      if (pages[i] === p + 1) { p = pages[i]; continue; }
      r.push(s === p ? `${s}` : `${s}-${p}`);
      s = p = pages[i];
    }
    return r.join(', ');
  }

  function showResults(results, scroll = true) {
    state.lastResults = results;
    const list = $('#resultList');
    list.innerHTML = '';
    const origKept = (pages) => state.file.size * (pages.length / state.numPages);
    results.forEach((r) => {
      const blob = r.blob || (r.blob = new Blob([r.bytes], { type: 'application/pdf' }));
      const li = document.createElement('li');
      const saved = origKept(r.pages) - blob.size;
      const pct = Math.round((saved / origKept(r.pages)) * 100);
      li.innerHTML = `
        <div class="meta"><b>${r.name}</b>
        <small>${fmtSize(blob.size)} • ${t('resPages')} ${rangeLabel(r.pages)}${r.kept ? ' • ' + t('resKept') : pct > 0 ? ' • ' + t('resSmaller', pct) : ''}</small></div>
        <button class="btn btn-sm btn-accent" type="button">${t('download')}</button>`;
      li.querySelector('button').addEventListener('click', () => download(blob, r.name));
      list.appendChild(li);
    });
    const all = $('#downloadAll');
    all.hidden = results.length < 2;
    all.onclick = async () => {
      const z = new JSZip();
      results.forEach((r) => z.file(r.name, r.bytes));
      download(await z.generateAsync({ type: 'blob' }), state.file.name.replace(/\.pdf$/i, '') + '_parts.zip');
    };
    $('#results').hidden = false;
    if (scroll) $('#results').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------- حزمة المشروع ZIP ---------- */
  async function downloadProjectZip() {
    const btn = $('#zipBtn');
    btn.disabled = true;
    try {
      const files = Object.assign({}, window.__PROJECT_FILES__ || {});
      if (!Object.keys(files).length) throw new Error(t('zipNoEmbed'));
      const zip = new JSZip();
      const root = zip.folder('p-cuter');
      for (const [path, content] of Object.entries(files)) root.file(path, content);
      // ملف project-files.js يُولَّد من نفس الخريطة عشان تشتغل النسخة المفكوكة
      root.file('src/project-files.js', 'window.__PROJECT_FILES__ = ' + JSON.stringify(files) + ';\n');

      // المكتبات والأيقونة: نجلبها من الموقع نفسه، وإذا تعذر (file://) تنزل بـ npm run setup
      let missing = 0;
      const bins = [
        'vendor/pdf-lib.min.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js',
        'vendor/jszip.min.js', 'vendor/FileSaver.min.js', 'assets/icon.jpg',
        
        'fonts/Mario-Arabic-Regular.otf',
      ];
      await Promise.all(
        bins.map(async (p) => {
          try {
            const r = await fetch(p);
            if (!r.ok) throw new Error(r.status);
            root.file(p, await r.arrayBuffer());
          } catch {
            missing++;
          }
        })
      );
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      download(blob, 'p-cuter.zip');
      toast(missing ? t('zipLibs') : t('zipOk'));
    } catch (e) {
      console.error(e);
      toast(t('zipFail') + e.message);
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- ربط الأحداث ---------- */
  const dz = $('#dropzone');
  const input = $('#fileInput');
  input.addEventListener('change', () => loadFile(input.files[0]));
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  ['dragenter', 'dragover'].forEach((ev) =>
    document.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('is-over'); })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    document.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'drop' || e.target === document.documentElement) dz.classList.remove('is-over'); })
  );
  document.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) loadFile(f);
  });

  $('#resetBtn').addEventListener('click', () => {
    resetState();
    input.value = '';
    $('#workspace').hidden = true;
    $('#dropSection').hidden = false;
  });

  $$('.toolbar [data-act]').forEach((b) =>
    b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'all') for (let i = 1; i <= state.numPages; i++) state.keep.add(i);
      if (act === 'none') state.keep.clear();
      if (act === 'invert') for (let i = 1; i <= state.numPages; i++) state.keep.has(i) ? state.keep.delete(i) : state.keep.add(i);
      if (act === 'clearcuts') state.cuts.clear();
      refreshGrid();
      updatePanel();
    })
  );

  $('#rangeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const set = parseRange($('#rangeInput').value);
    if (!set) return toast(t('badRange', state.numPages));
    state.keep = set;
    refreshGrid();
    updatePanel();
  });

  $$('.seg-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('#compressOn').addEventListener('change', (e) => { state.compress = e.target.checked; updatePanel(); });
  $('#level').addEventListener('input', (e) => { state.level = Number(e.target.value); updatePanel(); });
  $('#runBtn').addEventListener('click', run);
  $('#zipBtn').addEventListener('click', downloadProjectZip);

  $$('.lang-btn').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  applyStatic();
  setMode('extract');

  // للاختبار الآلي
  window.__app = { state, loadFile, run, setMode, toggleCut, setLang };
})();
