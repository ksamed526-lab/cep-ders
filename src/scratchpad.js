// Faz 9 — karalama defteri (scratchpad) saf mantık modülü.
// Çizim motoruna (Skia) ve depolamaya dokunmaz: model, serileştirme, araç durumu,
// geri/ileri, puan limiti ve debounce'lu kayıt burada tanımlanır.
// Storage yalnızca enjekte edilir (createDebouncedSave).

export const SCRATCHPAD_VERSION = 1;
export const DEFAULT_BUDGET_POINTS = 8000;
export const DEFAULT_RECENT_LIMIT = 20;
export const RECENT_KEY = 'cep2.recentSketches';

export const TOOL_PEN = 'pen';
export const TOOL_ERASER = 'eraser';

export const DEFAULT_TOOL = TOOL_PEN;
export const DEFAULT_COLOR = '#302A36';
export const DEFAULT_WIDTH = 4;

export const PEN_COLORS = ['#302A36', '#3B5BDB', '#C62828'];
export const PEN_WIDTHS = [2, 4, 6];
export const ERASER_WIDTHS = [8, 16, 24];

// {questionId} -> cep2.sketch.{questionId}
export function sketchKey(questionId) {
  return `cep2.sketch.${questionId}`;
}

export function createScratchpad(now = new Date()) {
  return { version: SCRATCHPAD_VERSION, strokes: [], updatedAt: now.toISOString() };
}

export function roundPoint(point, precision = 0) {
  const f = 10 ** precision;
  return { x: Math.round(point.x * f) / f, y: Math.round(point.y * f) / f };
}

function isValidPoint(p) {
  return p && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y);
}

function normalizeStroke(stroke, index) {
  const points = (Array.isArray(stroke.points) ? stroke.points : [])
    .filter(isValidPoint)
    .map((p) => roundPoint(p));
  return {
    id: typeof stroke.id === 'string' && stroke.id ? stroke.id : `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    tool: stroke.tool === TOOL_ERASER ? TOOL_ERASER : TOOL_PEN,
    color: typeof stroke.color === 'string' ? stroke.color : DEFAULT_COLOR,
    width: Number.isFinite(stroke.width) && stroke.width > 0 ? stroke.width : DEFAULT_WIDTH,
    points,
  };
}

// Bozuk/eksik kayıtları güvenli hale getirir. Yapı geçersizse boş defter döner.
export function normalizeScratchpad(value) {
  if (!value || typeof value !== 'object') return createScratchpad();
  const strokes = Array.isArray(value.strokes)
    ? value.strokes.map(normalizeStroke).filter((s) => s.points.length > 0)
    : [];
  return {
    version: SCRATCHPAD_VERSION,
    strokes,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
}

// Ham JSON stringi çözer; bozuk JSON'da boş deftere döner.
export function parseScratchpadJson(raw) {
  if (raw == null) return createScratchpad();
  try {
    return normalizeScratchpad(JSON.parse(raw));
  } catch {
    return createScratchpad();
  }
}

export function isEmptyScratchpad(state) {
  return !state || state.strokes.length === 0;
}

function touch(state, now) {
  return { ...state, updatedAt: now.toISOString() };
}

export function beginStroke(state, { id, tool = DEFAULT_TOOL, color = DEFAULT_COLOR, width = DEFAULT_WIDTH, point }, now = new Date()) {
  if (!isValidPoint(point)) return state;
  const rounded = roundPoint(point);
  const stroke = { id, tool, color, width, points: [rounded] };
  return { ...touch(state, now), strokes: [...state.strokes, stroke] };
}

// Son stroke'a nokta ekler. Aynı koordinata sahip ardışık noktaları teke indirir.
export function extendStroke(state, strokeId, point, now = new Date()) {
  if (!isValidPoint(point)) return state;
  const index = state.strokes.length - 1;
  const last = state.strokes[index];
  if (!last || last.id !== strokeId) return state;
  const rounded = roundPoint(point);
  const prev = last.points[last.points.length - 1];
  if (prev && prev.x === rounded.x && prev.y === rounded.y) return state;
  const strokes = state.strokes.slice();
  strokes[index] = { ...last, points: [...last.points, rounded] };
  return { ...touch(state, now), strokes };
}

export function endStroke(state, strokeId, now = new Date()) {
  const index = state.strokes.length - 1;
  const last = state.strokes[index];
  if (!last || last.id !== strokeId) return state;
  const strokes = state.strokes.slice();
  strokes[index] = { ...last, points: last.points.slice() };
  return { ...touch(state, now), strokes };
}

export function strokePointCount(state) {
  return state.strokes.reduce((acc, s) => acc + s.points.length, 0);
}

export function canUndo(state) {
  return state.strokes.length > 0;
}

export function canRedo(redoStack) {
  return Array.isArray(redoStack) && redoStack.length > 0;
}

// En eski stroke'u kaldırır ve geri/ileri yığını için döndürür.
export function undoStroke(state, now = new Date()) {
  if (!canUndo(state)) return { state, removed: null };
  const removed = state.strokes[state.strokes.length - 1];
  return {
    state: { ...touch(state, now), strokes: state.strokes.slice(0, -1) },
    removed,
  };
}

// Geri alınmış stroke'u yeniden ekler (ileri).
export function redoStroke(state, stroke, now = new Date()) {
  if (!stroke) return state;
  return { ...touch(state, now), strokes: [...state.strokes, stroke] };
}

export function clearStrokes(state, now = new Date()) {
  return { ...touch(state, now), strokes: [] };
}

// Puan limiti aşılırsa en eski stroke'lar silinir.
export function trimToBudget(state, budget = DEFAULT_BUDGET_POINTS, now = new Date()) {
  let strokes = state.strokes.slice();
  let count = strokePointCount({ strokes });
  while (strokes.length > 0 && count > budget) {
    count -= strokes[0].points.length;
    strokes = strokes.slice(1);
  }
  if (strokes.length === state.strokes.length) return state;
  return { ...touch(state, now), strokes };
}

export function serializeScratchpad(state) {
  return JSON.stringify({
    version: SCRATCHPAD_VERSION,
    strokes: state.strokes.map((s) => ({
      id: s.id,
      tool: s.tool,
      color: s.color,
      width: s.width,
      points: s.points.map((p) => roundPoint(p)),
    })),
    updatedAt: state.updatedAt,
  });
}

// En son karalama yapılan sorular (sıralı, kuyruk üstü en yeni). Boşluk bırakmaz.
export function pushRecentSketch(list, questionId, { limit = DEFAULT_RECENT_LIMIT } = {}) {
  const next = (Array.isArray(list) ? list : []).filter((id) => id !== questionId);
  next.unshift(questionId);
  return next.slice(0, limit);
}

// ---------------- ARAÇ DURUMU ----------------

export function createToolState({ tool = DEFAULT_TOOL, color = DEFAULT_COLOR, width = DEFAULT_WIDTH } = {}) {
  return { tool, color, width };
}

export function selectTool(state, next) {
  return { ...state, ...next };
}

// Silgi seçildiğinde kalınlık değerlerine sığdırır; rengi korunmaz (çizgide kullanılmaz).
export function eraserTool(width = 16) {
  return { tool: TOOL_ERASER, color: '#FFFFFF', width };
}

// ---------------- DEBOUNCE'LU KAYIT ----------------

// saveFn değerle çağrılır; hatayı sessizce yutar (çevrimdışı/yerel kullanımı bozmaz).
// flush() bekleyen kaydı anında tamamlar — testlerde ve ekran kapanışında kullanılır.
export function createDebouncedSave(saveFn, delayMs = 800) {
  let timer = null;
  let pending = null;
  let chain = Promise.resolve();

  const run = (value) => {
    chain = chain.then(() => saveFn(value)).catch(() => {});
  };

  return {
    schedule(value) {
      pending = value;
      if (timer != null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const snapshot = pending;
        pending = null;
        if (snapshot != null) run(snapshot);
      }, delayMs);
    },
    flush() {
      return new Promise((resolve) => {
        if (timer != null) {
          clearTimeout(timer);
          timer = null;
          const snapshot = pending;
          pending = null;
          if (snapshot != null) run(snapshot);
        }
        chain.then(() => resolve());
      });
    },
    cancel() {
      if (timer != null) {
        clearTimeout(timer);
        timer = null;
      }
      pending = null;
    },
    isPending() {
      return timer != null;
    },
  };
}
