// ==UserScript==
// @name         Registres vaudois : aperçu des PDF
// @namespace    https://nyg.github.io/acv-genealogie-index/
// @version      1.4.0
// @description  Affiche une page d'un PDF de davel-vd.ch ou du Staatsarchiv Zürich sans télécharger le fichier entier, avec le sommaire des registres indexés.
// @match        https://davel-vd.ch/*
// @match        https://suche.staatsarchiv.djiktzh.ch/*
// @match        https://nyg.github.io/acv-genealogie-index/*
// @run-at       document-start
// @grant        none
// @downloadURL  https://nyg.github.io/acv-genealogie-index/apercu.user.js
// @updateURL    https://nyg.github.io/acv-genealogie-index/apercu.user.js
// ==/UserScript==

(() => {
  const SITE_HOST = 'nyg.github.io';
  const PAGE_MAP_URL = 'https://nyg.github.io/acv-genealogie-index/pdf-pages.json';
  const UPLOADS_PATH = '/uploads/r/null/';
  const PENDING_KEY = 'acv-apercu';
  const ZOOM_KEY = 'acv-apercu-zoom';
  const TOC_KEY = 'acv-apercu-sommaire';
  const ZOOMS = [0, 1, 1.5, 2, 3, 4];
  const PAGE_JUMP = 10;
  const PREFETCH_DELAY_MS = 1500;
  const NAVIGATION_DELAY_MS = 150;
  const STAGE_PADDING = 8;

  const hashParams = () => new URLSearchParams(location.hash.slice(1));
  const whenReady = callback => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', callback, { once: true }) : callback();
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const stored = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

  if (location.hostname === SITE_HOST) {
    const announce = () => {
      document.documentElement.dataset.acvApercu = '';
      document.dispatchEvent(new Event('acv-apercu'));
    };
    if (document.documentElement) announce(); else whenReady(announce);
    return;
  }

  const PDFJS_BUILD = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build';
const RANGE_BYTES = 1048576;
const RENDER_SCALE = 300 / 72;
const RENDER_MAX_SIDE = 8000;
const JPEG_QUALITY = 0.9;
const RENDER_CACHE = 20;

const loadPdfjs = () => import(`${PDFJS_BUILD}/pdf.min.mjs`).then(pdfjs => {
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BUILD}/pdf.worker.min.mjs`;
  return pdfjs;
});

const createPdfjsReader = (urlOf, load = loadPdfjs) => {
  const documents = new Map();
  const images = new Map();
  let library = null;

  const documentOf = path => {
    if (!documents.has(path)) {
      library ??= load().catch(error => { library = null; throw error; });
      documents.set(path, library
        .then(pdfjs => pdfjs.getDocument({ url: urlOf(path), disableAutoFetch: true, disableStream: true, rangeChunkSize: RANGE_BYTES }).promise)
        .catch(error => { documents.delete(path); throw error; }));
    }
    return documents.get(path);
  };

  const openDoc = async path => {
    const pdf = await documentOf(path);
    // getDownloadInfo() would wait for the whole file, which auto-fetch being off never loads.
    const { contentLength } = await pdf.getMetadata();
    return { url: urlOf(path), size: contentLength, pages: Array.from({ length: pdf.numPages }) };
  };

  const render = async page => {
    const { width, height } = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(RENDER_SCALE, RENDER_MAX_SIDE / Math.max(width, height)) });
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(viewport.width), height: Math.round(viewport.height) });
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    page.cleanup();
    return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
  };

  const imageOf = async (path, n) => {
    const key = `${path}#${n}`;
    if (images.has(key)) return images.get(key);
    const pdf = await documentOf(path);
    const source = URL.createObjectURL(await render(await pdf.getPage(n)));
    images.set(key, source);
    if (images.size > RENDER_CACHE) {
      const [oldest, oldSource] = images.entries().next().value;
      URL.revokeObjectURL(oldSource);
      images.delete(oldest);
    }
    return source;
  };

  // The rendered image already includes the page's own rotation.
  const pageInfo = async () => ({ rotate: 0 });

  return { openDoc, imageOf, pageInfo };
};

  const TEXT = {
    fr: {
      browse: 'Feuilleter le PDF page par page',
      previous: 'Page précédente (←)',
      next: 'Page suivante (→)',
      jumpBack: `Reculer de ${PAGE_JUMP} pages (Maj + ←)`,
      jumpForward: `Avancer de ${PAGE_JUMP} pages (Maj + →)`,
      pdfPage: 'PDF p.',
      zoomOut: 'Réduire (−)',
      fit: 'Ajuster',
      fitTitle: 'Page entière (0)',
      zoomIn: 'Agrandir (+)',
      rotate: "Pivoter d'un quart de tour (R)",
      wholePdf: 'PDF entier',
      megabytes: 'Mo',
      close: 'Fermer (Échap)',
      retry: 'Réessayer',
      opening: 'Ouverture du PDF…',
      loading: 'Chargement…',
      failure: 'Échec :',
    },
    de: {
      browse: 'PDF seitenweise durchblättern',
      previous: 'Vorherige Seite (←)',
      next: 'Nächste Seite (→)',
      jumpBack: `${PAGE_JUMP} Seiten zurück (Umschalt + ←)`,
      jumpForward: `${PAGE_JUMP} Seiten vor (Umschalt + →)`,
      pdfPage: 'PDF S.',
      zoomOut: 'Verkleinern (−)',
      fit: 'Einpassen',
      fitTitle: 'Ganze Seite (0)',
      zoomIn: 'Vergrössern (+)',
      rotate: 'Um 90° drehen (R)',
      wholePdf: 'Ganzes PDF',
      megabytes: 'MB',
      close: 'Schliessen (Esc)',
      retry: 'Erneut versuchen',
      opening: 'PDF wird geöffnet…',
      loading: 'Wird geladen…',
      failure: 'Fehler:',
    },
  };

  const SITES = {
    'davel-vd.ch': {
      language: 'fr',
      challengePath: '/js_challenge.html',
      pageMap: true,
      reader: () => {
        if (!window.pdf) {
          (() => {
  const DELAY_MS = 1500;
  const UPLOADS_PREFIX = 'https://davel-vd.ch/uploads/r/null/';
  const TAIL_BYTES = 262144;
  const CHUNK_BYTES = 4096;
  const STRIP_MAX_HEIGHT = 300;
  const IMAGE_CACHE = 40;
  const NUMBER_ROWS = 12;

  const state = (window.__pdf ??= { docs: {}, profiles: {}, queue: [], running: false, errors: [], requests: 0, last: 0, images: new Map() });

  // Timers of a hidden tab fire about once a minute; a worker's timers keep their pace.
  const timer = new Worker(URL.createObjectURL(new Blob(['onmessage = e => setTimeout(() => postMessage(e.data.id), e.data.ms)'], { type: 'text/javascript' })));
  const waiting = new Map();
  let sequence = 0;
  timer.onmessage = event => { waiting.get(event.data)(); waiting.delete(event.data); };
  const sleep = ms => new Promise(resolve => { const id = ++sequence; waiting.set(id, resolve); timer.postMessage({ id, ms }); });

  const pace = async () => {
    const wait = state.last + (state.delay ?? DELAY_MS) - Date.now();
    if (wait > 0) await sleep(wait);
    state.last = Date.now();
    state.requests++;
  };

  const fetchRange = async (url, range) => {
    await pace();
    const response = await fetch(url, { headers: { Range: `bytes=${range}` } });
    if (response.status !== 206) throw new Error(`${url}: HTTP ${response.status} for range ${range}`);
    return new Uint8Array(await response.arrayBuffer());
  };

  const latin = bytes => new TextDecoder('latin1').decode(bytes);
  const refs = text => (text.match(/\d+\s+\d+\s+R/g) || []).map(ref => +ref.split(/\s/)[0]);
  const ref = (text, key) => +(new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(text) || [])[1] || null;
  const number = (text, key) => +(new RegExp(`/${key}\\s+(-?\\d+)`).exec(text) || [])[1] || 0;
  const pdfUrl = path => path.startsWith('http') ? path : UPLOADS_PREFIX + path;

  const inflate = async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());

  const unpredict = (data, dict) => {
    const predictor = number(dict, 'Predictor');
    if (predictor < 10) return data;
    const columns = number(dict, 'Columns') || 1;
    const rows = data.length / (columns + 1);
    const out = new Uint8Array(rows * columns);
    for (let row = 0; row < rows; row++) {
      const filter = data[row * (columns + 1)];
      for (let col = 0; col < columns; col++) {
        const raw = data[row * (columns + 1) + 1 + col];
        const left = col ? out[row * columns + col - 1] : 0;
        const up = row ? out[(row - 1) * columns + col] : 0;
        const upLeft = row && col ? out[(row - 1) * columns + col - 1] : 0;
        const paeth = () => {
          const p = left + up - upLeft;
          const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)];
          return a <= b && a <= c ? left : b <= c ? up : upLeft;
        };
        const base = [0, left, up, (left + up) >> 1, filter === 4 ? paeth() : 0][filter];
        out[row * columns + col] = (raw + base) & 0xff;
      }
    }
    return out;
  };

  const openDoc = async path => {
    const url = pdfUrl(path);
    if (state.docs[url]) return state.docs[url];
    await pace();
    const size = +(await fetch(url, { method: 'HEAD' })).headers.get('content-length');
    const tail = await fetchRange(url, `-${Math.min(size, TAIL_BYTES)}`);
    const tailStart = size - tail.length;

    const bytesAt = async (offset, length) => offset >= tailStart
      ? tail.slice(offset - tailStart, offset - tailStart + length)
      : fetchRange(url, `${offset}-${Math.min(size, offset + length) - 1}`);

    const streamObjectAt = async offset => {
      let bytes = await bytesAt(offset, CHUNK_BYTES);
      const header = /^\s*(\d+)\s+\d+\s+obj\s*<<([^]*?)>>\s*stream\r?\n/.exec(latin(bytes.slice(0, CHUNK_BYTES)));
      if (!header) throw new Error(`${url}: no stream object at ${offset}`);
      const length = ref(header[2], 'Length') ? +(/^\s*(\d+)/.exec(await object(ref(header[2], 'Length')))[1]) : number(header[2], 'Length');
      if (header[0].length + length > bytes.length) bytes = await bytesAt(offset, header[0].length + length);
      let data = bytes.slice(header[0].length, header[0].length + length);
      if (/FlateDecode/.test(header[2])) data = unpredict(await inflate(data), header[2]);
      return { id: +header[1], dict: header[2], data };
    };

    const entries = {};
    let trailer = '';
    const readXref = async offset => {
      const head = await bytesAt(offset, 4);
      if (latin(head) === 'xref') {
        const text = latin(await bytesAt(offset, offset >= tailStart ? size - offset : 1048576));
        const [table, rest] = text.split('trailer');
        for (const section of table.matchAll(/(\d+)\s+(\d+)\s*\r?\n((?:\d{10} \d{5} [nf]\s*)+)/g)) {
          section[3].trim().split(/\s*\r?\n\s*|\s{2,}/).forEach((line, index) => {
            const [entryOffset, , kind] = line.trim().split(' ');
            entries[+section[1] + index] ??= kind === 'n' ? { type: 1, offset: +entryOffset } : { type: 0 };
          });
        }
        const dict = /<<([^]*?)>>\s*startxref/.exec(rest)?.[1] ?? rest;
        trailer ||= dict;
        return number(dict, 'Prev') || null;
      }
      const stream = await streamObjectAt(offset);
      const widths = /\/W\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(stream.dict).slice(1).map(Number);
      const index = /\/Index\s*\[([^\]]*)\]/.exec(stream.dict)?.[1].trim().split(/\s+/).map(Number) ?? [0, number(stream.dict, 'Size')];
      const read = (position, width) => { let value = 0; for (let i = 0; i < width; i++) value = value * 256 + stream.data[position + i]; return value; };
      let position = 0;
      for (let s = 0; s < index.length; s += 2) {
        for (let k = 0; k < index[s + 1]; k++) {
          const type = widths[0] ? read(position, widths[0]) : 1;
          const second = read(position + widths[0], widths[1]);
          const third = read(position + widths[0] + widths[1], widths[2]);
          entries[index[s] + k] ??= type === 1 ? { type, offset: second } : type === 2 ? { type, stream: second, index: third } : { type: 0 };
          position += widths[0] + widths[1] + widths[2];
        }
      }
      trailer ||= stream.dict;
      return number(stream.dict, 'Prev') || null;
    };

    let xref = +/startxref\s+(\d+)/.exec(latin(tail.slice(-1024)))[1];
    const seen = new Set();
    while (xref !== null && !seen.has(xref)) {
      seen.add(xref);
      xref = await readXref(xref);
    }

    const offsets = Object.values(entries).filter(entry => entry.type === 1).map(entry => entry.offset).sort((a, b) => a - b).concat([size]);
    const objectSize = id => { const offset = entries[id].offset; return offsets[offsets.indexOf(offset) + 1] - offset; };

    const cache = {};
    const objectStreams = {};
    async function object(id) {
      if (id in cache) return cache[id];
      const entry = entries[id];
      if (!entry || entry.type === 0) return (cache[id] = '');
      if (entry.type === 2) {
        if (!objectStreams[entry.stream]) {
          const stream = await streamObjectAt(entries[entry.stream].offset);
          const first = number(stream.dict, 'First');
          const all = latin(stream.data);
          const pairs = all.slice(0, first).trim().split(/\s+/).map(Number);
          const bodies = {};
          for (let i = 0; i < pairs.length; i += 2) bodies[pairs[i]] = all.slice(first + pairs[i + 1], i + 2 < pairs.length ? first + pairs[i + 3] : undefined);
          objectStreams[entry.stream] = bodies;
        }
        return (cache[id] = objectStreams[entry.stream][id]);
      }
      const body = bytes => /^\s*\d+\s+\d+\s+obj([^]*?)(?:stream|endobj)/.exec(latin(bytes))?.[1];
      return (cache[id] = body(await bytesAt(entry.offset, CHUNK_BYTES)) ?? body(await bytesAt(entry.offset, objectSize(id))));
    }
    const cheap = id => entries[id]?.type === 2 || entries[id]?.offset >= tailStart;

    const root = await object(ref(trailer, 'Root'));
    const info = ref(trailer, 'Info') ? await object(ref(trailer, 'Info')) : '';
    const pagesRoot = await object(ref(root, 'Pages'));
    const pages = [];
    const walk = async (node, id) => {
      const kids = refs(/\/Kids\s*\[([^\]]*)\]/.exec(node)?.[1] ?? '');
      if (!/\/Type\s*\/Pages\b/.test(node)) pages.push(id);
      else if (number(node, 'Count') === kids.length) pages.push(...kids);
      else for (const kid of kids) await walk(await object(kid), kid);
    };
    await walk(pagesRoot, ref(root, 'Pages'));

    const doc = {
      url, size, pages, object, objectSize, cheap,
      offsetOf: id => entries[id].offset,
      producer: /\/Producer\s*\(([^)]*)\)/.exec(info)?.[1] ?? '',
      created: /\/CreationDate\s*\(D:(\d{8})/.exec(info)?.[1] ?? '',
      defaultBox: /\/MediaBox\s*\[([^\]]*)\]/.exec(pagesRoot)?.[1] ?? '',
    };
    return (state.docs[url] = doc);
  };

  const pageInfo = async (doc, n) => {
    const page = await doc.object(doc.pages[n - 1]);
    const box = (/\/MediaBox\s*\[([^\]]*)\]/.exec(page)?.[1] ?? doc.defaultBox).trim().split(/\s+/).map(Number);
    const resources = ref(page, 'Resources') ? await doc.object(ref(page, 'Resources')) : page;
    const xobjects = /\/XObject\s*<<([^>]*)>>/.exec(resources)?.[1] ?? (ref(resources, 'XObject') ? await doc.object(ref(resources, 'XObject')) : '');
    const image = refs(xobjects).sort((a, b) => doc.objectSize(b) - doc.objectSize(a))[0];
    const contents = refs(/\/Contents\s*\[([^\]]*)\]/.exec(page)?.[1] ?? /\/Contents\s+(\d+\s+\d+\s+R)/.exec(page)?.[1] ?? '');
    return {
      n,
      w: Math.round(box[2] - box[0]),
      h: Math.round(box[3] - box[1]),
      rotate: number(page, 'Rotate'),
      image,
      text: Math.max(0, ...contents.map(doc.objectSize)) > 400,
    };
  };

  const similar = (a, b) => !a.strip && !b.strip && Math.abs(a.w - b.w) / a.w < 0.12 && Math.abs(a.h - b.h) / a.h < 0.04;

  const segment = infos => {
    const segments = [];
    for (const info of infos) {
      const current = segments.at(-1);
      if (info.h <= STRIP_MAX_HEIGHT) { segments.push({ strip: true, from: info.n, to: info.n }); continue; }
      if (current && similar(current, info)) {
        current.to = info.n;
        current.count++;
        current.w += (info.w - current.w) / current.count;
        current.h += (info.h - current.h) / current.count;
      } else segments.push({ from: info.n, to: info.n, w: info.w, h: info.h, count: 1 });
    }
    // Absorbs inserted slips and recto/verso alternations: a run of up to 3 pages between two similar runs.
    for (let k = 1; k < segments.length - 1; k++) {
      const [before, middle, after] = segments.slice(k - 1, k + 2);
      if (!middle.strip && middle.to - middle.from < 3 && similar(before, after)) {
        before.to = after.to;
        segments.splice(k, 2);
        k--;
      }
    }
    for (let k = 1; k < segments.length; k++) {
      if (similar(segments[k - 1], segments[k])) {
        segments[k - 1].to = segments[k].to;
        segments.splice(k--, 1);
      }
    }
    return segments;
  };

  const profile = async (path, { full = false } = {}) => {
    const doc = await openDoc(path);
    const result = { pdf: doc.url.replace(UPLOADS_PREFIX, ''), size: doc.size, pages: doc.pages.length, producer: doc.producer, created: doc.created };
    if (!full && !doc.cheap(doc.pages[0])) return { ...result, layout: 'skipped: page objects are spread through the file (profile(path, { full: true }) costs one request per page)' };
    const infos = [];
    for (let n = 1; n <= doc.pages.length; n++) infos.push(await pageInfo(doc, n));
    return {
      ...result,
      text: infos.some(info => info.text),
      strips: infos.filter(info => info.h <= STRIP_MAX_HEIGHT).map(info => info.n),
      segments: segment(infos).filter(s => !s.strip).map(s => [s.from, s.to, Math.round(s.w), Math.round(s.h)]),
    };
  };

  const run = async () => {
    if (state.running) return;
    state.running = true;
    try {
      while (state.queue.length) {
        const [key, path, options] = state.queue[0];
        try {
          state.profiles[key] = await profile(path, options);
        } catch (error) {
          state.errors.push(`${key}: ${error.message}`);
        }
        state.queue.shift();
      }
    } finally {
      state.running = false;
    }
  };

  const enqueue = (registers, options = {}) => {
    for (const [key, path] of Object.entries(registers)) if (!state.profiles[key]) state.queue.push([key, path, options]);
    run();
    return state.queue.length;
  };

  const imageOf = async (path, n) => {
    const doc = await openDoc(path);
    const key = `${doc.url}#${n}`;
    if (state.images.has(key)) return state.images.get(key);
    const { image } = await pageInfo(doc, n);
    const offset = doc.offsetOf(image);
    const bytes = await fetchRange(doc.url, `${offset}-${offset + doc.objectSize(image) - 1}`);
    const text = latin(bytes.slice(0, 2048));
    const header = /stream\r?\n/.exec(text);
    const dict = text.slice(0, header.index);
    const start = header.index + header[0].length;
    const data = bytes.slice(start, ref(dict, 'Length') ? bytes.length : start + number(dict, 'Length'));
    const type = /DCTDecode/.test(dict) ? 'image/jpeg' : /JPXDecode/.test(dict) ? 'image/jp2' : null;
    if (!type) throw new Error(`page ${n}: image format not displayable (${dict.replace(/\s+/g, ' ').slice(0, 120)})`);
    const blob = URL.createObjectURL(new Blob([data], { type }));
    state.images.set(key, blob);
    if (state.images.size > IMAGE_CACHE) {
      const [oldest, oldBlob] = state.images.entries().next().value;
      URL.revokeObjectURL(oldBlob);
      state.images.delete(oldest);
    }
    return blob;
  };

  const overlay = () => {
    const box = document.getElementById('pdf-view') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'pdf-view' }));
    box.innerHTML = '';
    return box;
  };

  const label = (context, n) => {
    context.fillStyle = '#000';
    context.fillRect(0, 0, 64, 24);
    context.fillStyle = '#ff0';
    context.font = 'bold 18px sans-serif';
    context.fillText(String(n), 6, 18);
  };

  const loadImages = async (path, pages) => {
    const images = [];
    for (const n of pages) {
      const image = new Image();
      image.src = await imageOf(path, n);
      await image.decode();
      images.push([n, image]);
    }
    return images;
  };

  // A turned page (rotate) is cropped as it reads once turned: `from` counts from its top, `left` from its left.
  const drawCrop = (context, image, { from, band, left, right, rotate }, dx, dw, dh) => {
    const [width, height] = [image.naturalWidth * (right - left), image.naturalHeight * band];
    const [sx, sy] = [image.naturalWidth * left, image.naturalHeight * from];
    context.save();
    if (rotate) {
      context.translate(dx + dw, dh);
      context.rotate(Math.PI);
      context.drawImage(image, image.naturalWidth - sx - width, image.naturalHeight - sy - height, width, height, 0, 0, dw, dh);
    } else context.drawImage(image, sx, sy, width, height, dx, 0, dw, dh);
    context.restore();
  };

  const stack = (box, canvases) => {
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#222;display:flex;flex-direction:column;gap:3px;overflow:hidden';
    let used = 0;
    const hidden = [];
    for (const [n, canvas] of canvases) {
      canvas.style.cssText = 'width:100%;flex:none';
      box.appendChild(canvas);
      used += canvas.height * box.clientWidth / canvas.width + 3;
      if (used > innerHeight) hidden.push(n);
    }
    return hidden;
  };

  const view = async (path, pages, { band = null, from = 0, left = 0, right = 1, rotate = false } = {}) => {
    const images = await loadImages(path, pages);
    const box = overlay();
    const canvases = images.map(([n, image]) => {
      const canvas = document.createElement('canvas');
      const crop = { from, band: band ?? 1, left, right, rotate };
      const sourceWidth = image.naturalWidth * (right - left);
      canvas.width = band ? innerWidth : sourceWidth / 4;
      canvas.height = Math.round(canvas.width * image.naturalHeight * crop.band / sourceWidth);
      const context = canvas.getContext('2d');
      drawCrop(context, image, crop, 0, canvas.width, canvas.height);
      label(context, n);
      return [n, canvas];
    });
    if (band) return { pages, hidden: stack(box, canvases), requests: state.requests };
    box.style.cssText = `position:fixed;inset:0;z-index:99999;background:#222;display:grid;grid-template-columns:repeat(${pages.length},1fr);gap:4px;overflow:hidden`;
    for (const [, canvas] of canvases) {
      canvas.style.cssText = 'max-width:100%;max-height:calc(100vh - 8px);margin:auto';
      box.appendChild(canvas);
    }
    return { pages, requests: state.requests };
  };

  // Page numbers sit in the top left corner of versos and the top right corner of rectos: one row per page shows both corners.
  // Rows shrink to fit the pane, widening the corners first, so every requested page shows in one screenshot.
  const numbers = async (path, pages, { from = 0.01, band = 0.05, width = 0.3, rotate = false } = {}) => {
    if (pages.length > NUMBER_ROWS) throw new Error(`pdf.numbers: ${NUMBER_ROWS} pages at most per call`);
    const images = await loadImages(path, pages);
    const box = overlay();
    const half = Math.floor(innerWidth / 2) - 2;
    const rowMax = Math.floor((innerHeight - 3 * pages.length) / pages.length);
    const canvases = images.map(([n, image]) => {
      const bandHeight = image.naturalHeight * band;
      const corner = Math.min(0.5, Math.max(width, half * bandHeight / (rowMax * image.naturalWidth)));
      const height = Math.min(rowMax, Math.round(half * bandHeight / (image.naturalWidth * corner)));
      const drawWidth = Math.round(height * image.naturalWidth * corner / bandHeight);
      const canvas = document.createElement('canvas');
      canvas.width = innerWidth;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context.fillStyle = '#222';
      context.fillRect(0, 0, canvas.width, canvas.height);
      drawCrop(context, image, { from, band, left: 0, right: corner, rotate }, 0, drawWidth, height);
      drawCrop(context, image, { from, band, left: 1 - corner, right: 1, rotate }, canvas.width - drawWidth, drawWidth, height);
      label(context, n);
      return [n, canvas];
    });
    return { pages, hidden: stack(box, canvases), requests: state.requests };
  };

  const sizes = async (path, first = 1, last = null) => {
    const doc = await openDoc(path);
    const result = [];
    for (let n = first; n <= (last ?? doc.pages.length); n++) result.push([n, Math.round(doc.objectSize((await pageInfo(doc, n)).image) / 1000)]);
    return result;
  };

  const small = async (path, first = 2, last = null, ratio = 0.5) => {
    const all = await sizes(path, first, last);
    const median = all.map(([, kb]) => kb).sort((a, b) => a - b)[all.length >> 1];
    return all.filter(([, kb]) => kb < median * ratio).map(([n, kb]) => `${n}:${kb}`).join(' ');
  };

  const close = () => { document.getElementById('pdf-view')?.remove(); return 'closed'; };

  // Oversized on purpose: the browser tool writes results above its size limit to a file instead of the conversation.
  const padForFile = text => `${text}\n/*PAD*/${' x'.repeat(60000)}`;

  const exportProfiles = (...keys) => padForFile(JSON.stringify(Object.fromEntries(
    (keys.length ? keys : Object.keys(state.profiles)).filter(key => state.profiles[key]).map(key => [key, state.profiles[key]]),
  )));

  const status = () => ({
    running: state.running,
    queue: state.queue.map(([key]) => key),
    done: Object.keys(state.profiles),
    errors: state.errors,
    requests: state.requests,
  });

  // Returns after maxMs at most, so the browser tool call ends before its own timeout; call again while the queue is not empty.
  const idle = async (maxMs = 45000) => {
    const until = Date.now() + maxMs;
    while ((state.running || state.queue.length) && Date.now() < until) await sleep(1000);
    return status();
  };

  window.pdf = { enqueue, status, idle, profile, view, numbers, sizes, small, close, exportProfiles, openDoc, pageInfo, imageOf, segment, unpredict, state };
  return 'pdf probe ready';
})();
        }
        window.pdf.state.delay = 0;
        return window.pdf;
      },
      addButton: (button, place) => {
        button.style.margin = '0 10px 10px 0';
        place.before(button);
      },
      pdfs: () => {
        const link = document.querySelector(`a[href*="${UPLOADS_PATH}"][href$=".pdf"]`);
        if (!link) return [];
        return [{ path: link.pathname.slice(UPLOADS_PATH.length), title: document.querySelector('.referenceCode')?.textContent.trim() ?? '', place: link.closest('.digital-object-reference, .filename') ?? link }];
      },
    },
    'suche.staatsarchiv.djiktzh.ch': {
      language: 'de',
      reader: () => createPdfjsReader(path => `${location.origin}/${path}`),
      addButton: (button, place) => {
        button.style.margin = '0 0 0 10px';
        place.after(button);
      },
      pdfs: () => [...document.querySelectorAll('a[href*="openDoc(" i]')].flatMap(link => {
        const path = /openDoc\('([^']+\.pdf)'\)/i.exec(link.getAttribute('href'))?.[1];
        return path ? [{ path, title: document.querySelector('.veXDetailAttributValue')?.textContent.trim() ?? '', place: link }] : [];
      }),
    },
  };
  const site = SITES[location.hostname];
  const text = TEXT[site.language];

  if (site.challengePath) {
    if (location.pathname === site.challengePath) {
      if (hashParams().has('apercu')) sessionStorage.setItem(PENDING_KEY, JSON.stringify({ path: new URLSearchParams(location.search).get('redirect') ?? '/', hash: location.hash }));
      return;
    }

    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY));
    sessionStorage.removeItem(PENDING_KEY);
    if (pending && !location.hash && pending.path === location.pathname + location.search) history.replaceState(null, '', pending.hash);
  }

  const STYLE = `
    .viewer { position: fixed; inset: 0; display: flex; flex-direction: column; background: #1e1e1e; color: #eee; color-scheme: dark; font: 14px/1.4 system-ui, sans-serif; }
    .bar { display: grid; grid-template-columns: minmax(max-content, 1fr) minmax(0, auto) minmax(max-content, 1fr); align-items: center; gap: 6px 16px; padding: 6px 10px; background: #111; border-bottom: 1px solid #333; }
    .controls, .cell, .tools { display: flex; align-items: center; gap: 6px; }
    .controls { gap: 10px; }
    .cell[hidden] { display: none; }
    .cell:not([hidden]) ~ .cell:not([hidden]) { border-left: 1px solid #484848; padding-left: 10px; }
    .context { min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .title { font-weight: 600; margin-right: 4px; }
    .tools { justify-content: flex-end; }
    @media (max-width: 1100px) {
      .bar { display: flex; flex-wrap: wrap; }
      .controls, .tools { flex-wrap: wrap; }
      .tools { margin-left: auto; }
      .context { order: 1; width: 100%; }
    }
    button, .full { font: inherit; color: inherit; background: #2c2c2c; border: 1px solid #484848; border-radius: 4px; padding: 2px 10px; cursor: pointer; text-decoration: none; }
    button:hover, .full:hover { background: #3c3c3c; }
    button:disabled { opacity: 0.4; cursor: default; }
    input { font: inherit; width: 4em; text-align: right; color: inherit; background: #000; border: 1px solid #484848; border-radius: 4px; padding: 2px 6px; }
    .count, .also { color: #aaa; }
    .also { display: inline-flex; align-items: center; gap: 4px; }
    .where { color: #9fd9b9; }
    .notice { position: absolute; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 8px; padding: 4px 10px; background: #111; border: 1px solid #333; border-radius: 4px; }
    .notice[hidden] { display: none; }
    .status { color: #bbb; }
    .status.error { color: #ff8a80; }
    .main { position: relative; flex: 1; min-height: 0; display: flex; }
    .toc { width: min(300px, 70vw); flex: none; overflow: auto; background: #161616; border-right: 1px solid #333; }
    .toc ol { list-style: none; margin: 0; padding: 6px 0; }
    .toc button { display: grid; gap: 2px; width: 100%; text-align: left; background: none; border: 0; border-left: 3px solid transparent; border-radius: 0; padding: 6px 10px; }
    .toc button:hover { background: #262626; }
    .toc .current button { border-left-color: #4cc48b; background: #202a25; }
    .toc .content { font-weight: 600; }
    .toc .range, .toc .note { color: #aaa; font-size: 12px; }
    .stage { flex: 1; min-width: 0; overflow: auto; display: flex; padding: ${STAGE_PADDING}px; box-sizing: border-box; }
    .frame { position: relative; flex: none; margin: auto; }
    img { position: absolute; left: 50%; top: 50%; max-width: none; background: #fff; cursor: zoom-in; }
    .zoomed img { cursor: zoom-out; }
  `;

  const createViewer = () => {
    const reader = site.reader();

    const ROMAN = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
const toRoman = number => ROMAN.reduce(([text, rest], [value, letters]) => [text + letters.repeat(Math.floor(rest / value)), rest % value], ["", number])[0];
function fromRoman(text) {
  const values = [...text.toUpperCase()].map(letter => ROMAN.find(([, letters]) => letters === letter)[0]);
  return values.reduce((sum, value, index) => sum + (value < (values[index + 1] ?? 0) ? -value : value), 0);
}

const pageSpan = ([first, last], roman = false) => {
  const [a, b] = roman ? [toRoman(first), toRoman(last)] : [first, last];
  return first === last ? `${a}` : `${a}–${b}`;
};

const within = (value, a, b) => value >= Math.min(a, b) && value <= Math.max(a, b);

function locatePage(part, page) {
  const found = pdfPageOf(part, page);
  return part.approx ? { ...found, approx: true } : found;
}

function pdfPageOf(part, page) {
  if (part.pdf[0] === part.pdf[1]) return { pdf: part.pdf[0], approx: false };
  const points = [[part.pages[0], part.pdf[0]], ...part.anchors, [part.pages[1], part.pdf[1]]];
  const exact = points.find(([known]) => known === page);
  if (exact || !(part.anchors.length || part.spread)) return { pdf: exact ? exact[1] : part.pdf[0] + Math.abs(page - part.pages[0]), approx: false };
  const next = points.findIndex(([known], index) => index > 0 && within(page, points[index - 1][0], known));
  const [[fromPage, fromPdf], [toPage, toPdf]] = [points[next - 1], points[next]];
  return { pdf: Math.round(fromPdf + (page - fromPage) * (toPdf - fromPdf) / (toPage - fromPage)), approx: true };
}

function pdfTargets(unit, text) {
  const value = text.trim();
  const roman = /^[ivxlcdm]+$/i.test(value);
  if (!roman && !/^\d+$/.test(value)) return null;
  const page = roman ? fromRoman(value) : +value;
  return (unit.pdfParts ?? [])
    .filter(part => part.pages && within(page, ...part.pages) && (!roman || part.roman))
    .map(part => ({ part, ...locatePage(part, page) }));
}

function registerPageAt(part, pdf) {
  const found = registerPageOf(part, pdf);
  return found && part.approx ? { ...found, approx: true } : found;
}

function registerPageOf(part, pdf) {
  if (!part.pages || !within(pdf, ...part.pdf)) return null;
  const points = [[part.pages[0], part.pdf[0]], ...part.anchors, [part.pages[1], part.pdf[1]]];
  const exact = points.find(([, known]) => known === pdf);
  if (exact) return { page: exact[0], approx: false };
  if (!(part.anchors.length || part.spread)) return { page: part.pages[0] + Math.sign(part.pages[1] - part.pages[0]) * (pdf - part.pdf[0]), approx: false };
  const next = points.findIndex(([, known], index) => index > 0 && within(pdf, points[index - 1][1], known));
  const [[fromPage, fromPdf], [toPage, toPdf]] = [points[next - 1], points[next]];
  return { page: Math.round(fromPage + (pdf - fromPdf) * (toPage - fromPage) / (toPdf - fromPdf)), approx: true };
}

    let pageMaps = null;
    const pageMapOf = async pdfPath => site.pageMap ? (await (pageMaps ??= fetch(PAGE_MAP_URL).then(response => response.ok ? response.json() : {}).catch(() => ({}))))[pdfPath] ?? null : null;

    const host = document.createElement('acv-apercu');
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${STYLE}</style>
      <div class="viewer">
        <div class="bar">
          <div class="controls">
            <button class="cell toc-toggle" title="Sommaire du registre (S)" hidden>☰</button>
            <span class="cell">
              <button class="jump-back" title="${text.jumpBack}">−${PAGE_JUMP}</button>
              <button class="prev" title="${text.previous}">←</button>
              <button class="next" title="${text.next}">→</button>
              <button class="jump-forward" title="${text.jumpForward}">+${PAGE_JUMP}</button>
            </span>
            <span class="cell">
              <label>${text.pdfPage} <input class="page" inputmode="numeric" autocomplete="off"></label>
              <span class="count"></span>
            </span>
            <span class="cell register" hidden>
              <label>Registre p. <input class="register-page" autocomplete="off"></label>
              <span class="also"></span>
            </span>
          </div>
          <div class="context"><span class="title"></span> <span class="where"></span></div>
          <span class="tools">
            <button class="zoom-out" title="${text.zoomOut}">−</button>
            <button class="fit" title="${text.fitTitle}">${text.fit}</button>
            <button class="zoom-in" title="${text.zoomIn}">+</button>
            <button class="rotate" title="${text.rotate}">↻</button>
            <a class="full" target="_blank" rel="noopener">${text.wholePdf}</a>
            <button class="close" title="${text.close}">×</button>
          </span>
        </div>
        <div class="main">
          <nav class="toc" aria-label="Sommaire du registre" hidden><ol></ol></nav>
          <div class="stage"><div class="frame"><img alt=""></div></div>
          <div class="notice" hidden>
            <span class="status" aria-live="polite"></span>
            <button class="retry" hidden>${text.retry}</button>
          </div>
        </div>
      </div>`;
    const $ = selector => root.querySelector(selector);
    const [stage, frame, image, pageInput, registerInput, toc] = ['.stage', '.frame', 'img', '.page', '.register-page', '.toc'].map($);

    let path = null;
    let title = '';
    let opening = null;
    let doc = null;
    let entry = null;
    let current = 0;
    let natural = null;
    let pageRotation = 0;
    let rotation = 0;
    let originalTitle = null;
    let zoom = 0;
    const savedZoom = +stored(ZOOM_KEY, 0);
    if (ZOOMS.includes(savedZoom)) zoom = savedZoom;

    const loading = new Map();
    const load = n => {
      const key = `${path}#${n}`;
      if (!loading.has(key)) loading.set(key, reader.imageOf(path, n).finally(() => loading.delete(key)));
      return loading.get(key);
    };

    const failure = error => `${text.failure} ${error.message.replace(/^\S+\.pdf: /, '')}`;

    const setStatus = (text, failed = false) => {
      const status = $('.status');
      status.textContent = text;
      status.classList.toggle('error', failed);
      $('.retry').hidden = !failed;
      $('.notice').hidden = !text;
    };

    const layout = () => {
      if (!natural) return;
      const turn = (pageRotation + rotation) % 360;
      const [width, height] = turn % 180 ? [natural.height, natural.width] : [natural.width, natural.height];
      const room = { width: stage.clientWidth - 2 * STAGE_PADDING, height: stage.clientHeight - 2 * STAGE_PADDING };
      const scale = zoom ? zoom * room.width / width : Math.min(room.width / width, room.height / height);
      frame.style.width = `${width * scale}px`;
      frame.style.height = `${height * scale}px`;
      image.style.width = `${natural.width * scale}px`;
      image.style.height = `${natural.height * scale}px`;
      image.style.transform = `translate(-50%, -50%) rotate(${turn}deg)`;
      stage.classList.toggle('zoomed', zoom > 0);
    };

    const setZoom = (value, focus = { x: 0.5, y: 0.5 }) => {
      const point = {
        x: (stage.scrollLeft + stage.clientWidth * focus.x) / stage.scrollWidth,
        y: (stage.scrollTop + stage.clientHeight * focus.y) / stage.scrollHeight,
      };
      zoom = value;
      store(ZOOM_KEY, zoom);
      layout();
      stage.scrollLeft = point.x * stage.scrollWidth - stage.clientWidth * focus.x;
      stage.scrollTop = point.y * stage.scrollHeight - stage.clientHeight * focus.y;
    };
    const stepZoom = step => setZoom(ZOOMS[Math.min(Math.max(ZOOMS.indexOf(zoom) + step, 0), ZOOMS.length - 1)]);
    const rotate = () => { rotation = (rotation + 90) % 360; layout(); };

    const pageLabel = (part, page) => (part.roman ? toRoman(page) : page);

    const markPosition = () => {
      if (!entry) return;
      const items = toc.querySelectorAll('li');
      const here = entry.pdfParts.flatMap((part, index) => {
        const inside = within(current, ...part.pdf);
        items[index].classList.toggle('current', inside);
        if (!inside) return [];
        const at = registerPageAt(part, current);
        return [at ? `${part.content}, p. ${at.approx ? '≈ ' : ''}${pageLabel(part, at.page)}` : part.content];
      });
      $('.where').textContent = here.join(' · ');
    };

    const setEntry = found => {
      entry = found;
      $('.toc-toggle').hidden = !entry;
      $('.register').hidden = !entry;
      toc.hidden = !entry || stored(TOC_KEY, '1') !== '1';
      $('.where').textContent = '';
      if (!entry) return;
      registerInput.inputMode = entry.pdfParts.some(part => part.roman) ? 'text' : 'numeric';
      toc.querySelector('ol').replaceChildren(...entry.pdfParts.map(part => {
        const line = (className, text) => Object.assign(document.createElement('span'), { className, textContent: text });
        const button = document.createElement('button');
        button.append(line('content', part.content), line('range', `PDF p. ${pageSpan(part.pdf)}${part.pages ? ` · registre p. ${pageSpan(part.pages, part.roman)}` : ''}`));
        if (part.note) button.append(line('note', part.note));
        button.addEventListener('click', () => show(part.pdf[0]));
        const item = document.createElement('li');
        item.append(button);
        return item;
      }));
      markPosition();
    };

    const toggleToc = () => {
      if (!entry) return;
      toc.hidden = !toc.hidden;
      store(TOC_KEY, toc.hidden ? '0' : '1');
    };

    const prefetch = async n => {
      for (const neighbour of [n + 1, n - 1]) {
        await sleep(PREFETCH_DELAY_MS);
        if (n !== current) return;
        if (neighbour >= 1 && neighbour <= doc.pages.length) await load(neighbour).catch(() => {});
      }
    };

    const show = async n => {
      if (!doc) return;
      n = Math.min(Math.max(n, 1), doc.pages.length);
      current = n;
      pageInput.value = n;
      registerInput.value = '';
      $('.also').replaceChildren();
      markPosition();
      $('.prev').disabled = $('.jump-back').disabled = n === 1;
      $('.next').disabled = $('.jump-forward').disabled = n === doc.pages.length;
      $('.full').href = `${doc.url}#page=${n}`;
      history.replaceState(null, '', `#${new URLSearchParams({ apercu: '', page: n, pdf: path, titre: title })}`);
      whenReady(() => {
        originalTitle ??= document.title;
        document.title = `${title} · ${text.pdfPage} ${n}`;
      });
      setStatus(text.loading);
      await sleep(NAVIGATION_DELAY_MS);
      if (n !== current) return;
      try {
        const source = await load(n);
        const { rotate: turn } = await reader.pageInfo(doc, n);
        const decoded = new Image();
        decoded.src = source;
        await decoded.decode();
        if (n !== current) return;
        image.src = source;
        natural = { width: decoded.naturalWidth, height: decoded.naturalHeight };
        pageRotation = turn;
        layout();
        stage.scrollTop = 0;
        setStatus('');
        prefetch(n);
      } catch (error) {
        if (n === current) setStatus(failure(error), true);
      }
    };

    const showRegisterPage = () => {
      const typed = registerInput.value;
      const targets = pdfTargets(entry, typed);
      registerInput.blur();
      if (!targets?.length) {
        $('.also').replaceChildren(targets ? 'hors des pages connues' : 'numéro de page ?');
        return;
      }
      const chosen = targets.find(target => within(current, ...target.part.pdf)) ?? targets[0];
      show(chosen.pdf);
      registerInput.value = typed;
      const others = targets.filter(target => target !== chosen).map(target => {
        const button = Object.assign(document.createElement('button'), { textContent: `${target.approx ? '≈ ' : ''}PDF p. ${target.pdf}`, title: target.part.content });
        button.addEventListener('click', () => show(target.pdf));
        return button;
      });
      if (others.length) $('.also').append('aussi', ...others);
    };

    const mount = () => {
      if (host.isConnected) return;
      document.body.append(host);
      document.documentElement.style.overflow = 'hidden';
    };

    const open = async (newPath, n, newTitle) => {
      whenReady(mount);
      title = newTitle || 'PDF';
      $('.title').textContent = title;
      if (newPath !== path || !opening) {
        path = newPath;
        doc = null;
        setEntry(null);
        opening = reader.openDoc(path).catch(error => { opening = null; throw error; });
        pageMapOf(path).then(found => path === newPath && setEntry(found));
      }
      setStatus(text.opening);
      try {
        const opened = await opening;
        if (path !== newPath) return;
        doc = opened;
      } catch (error) {
        if (path === newPath) setStatus(failure(error), true);
        return;
      }
      $('.count').textContent = `/ ${doc.pages.length}`;
      $('.full').textContent = `${text.wholePdf} (${Math.round(doc.size / 1048576)} ${text.megabytes})`;
      show(n ?? (await pageMapOf(path))?.pdfParts[0].pdf[0] ?? 1);
    };

    const close = () => {
      if (!host.isConnected) return;
      host.remove();
      document.documentElement.style.overflow = '';
      if (originalTitle !== null) document.title = originalTitle;
      current = 0;
      history.replaceState(null, '', location.pathname + location.search);
    };

    const keys = {
      ArrowLeft: event => show(current - (event.shiftKey ? PAGE_JUMP : 1)),
      ArrowRight: event => show(current + (event.shiftKey ? PAGE_JUMP : 1)),
      '+': () => stepZoom(1),
      '=': () => stepZoom(1),
      '-': () => stepZoom(-1),
      0: () => setZoom(0),
      r: rotate,
      R: rotate,
      s: toggleToc,
      S: toggleToc,
      Escape: close,
    };
    addEventListener('keydown', event => {
      const action = keys[event.key];
      if (!host.isConnected || !action || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.composedPath()[0].tagName === 'INPUT' && event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      action(event);
    }, true);
    image.addEventListener('click', event => {
      const box = stage.getBoundingClientRect();
      setZoom(zoom ? 0 : 1, { x: (event.clientX - box.left) / stage.clientWidth, y: (event.clientY - box.top) / stage.clientHeight });
    });
    pageInput.addEventListener('change', () => {
      show(Math.round(+pageInput.value) || current);
      pageInput.blur();
    });
    registerInput.addEventListener('change', showRegisterPage);
    $('.toc-toggle').addEventListener('click', toggleToc);
    $('.prev').addEventListener('click', () => show(current - 1));
    $('.next').addEventListener('click', () => show(current + 1));
    $('.jump-back').addEventListener('click', () => show(current - PAGE_JUMP));
    $('.jump-forward').addEventListener('click', () => show(current + PAGE_JUMP));
    $('.zoom-out').addEventListener('click', () => stepZoom(-1));
    $('.fit').addEventListener('click', () => setZoom(0));
    $('.zoom-in').addEventListener('click', () => stepZoom(1));
    $('.rotate').addEventListener('click', rotate);
    $('.close').addEventListener('click', close);
    $('.retry').addEventListener('click', () => location.reload());
    new ResizeObserver(layout).observe(stage);
    return { open, close };
  };

  const addBrowseButtons = () => {
    for (const { path, title, place } of site.pdfs()) {
      const button = Object.assign(document.createElement('a'), { href: `#${new URLSearchParams({ apercu: '', pdf: path, titre: title })}`, textContent: text.browse });
      button.style.cssText = 'display: inline-block; padding: 6px 14px; border-radius: 4px; background: #127a4b; color: #fff; font-weight: 600; text-decoration: none';
      site.addButton(button, place);
    }
  };

  let viewer = null;
  const start = () => {
    const params = hashParams();
    if (!params.has('apercu') || !params.get('pdf')) {
      viewer?.close();
      return;
    }
    viewer ??= createViewer();
    viewer.open(params.get('pdf'), Math.round(+params.get('page')) || null, params.get('titre'));
  };
  addEventListener('hashchange', start);
  whenReady(addBrowseButtons);
  start();
})();
