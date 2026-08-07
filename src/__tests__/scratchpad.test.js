// Faz 9 — karalama defteri saf mantık testleri (node:test).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createScratchpad,
  normalizeScratchpad,
  parseScratchpadJson,
  beginStroke,
  extendStroke,
  endStroke,
  undoStroke,
  redoStroke,
  clearStrokes,
  trimToBudget,
  strokePointCount,
  serializeScratchpad,
  pushRecentSketch,
  sketchKey,
  createToolState,
  selectTool,
  eraserTool,
  createDebouncedSave,
  DEFAULT_BUDGET_POINTS,
  SCRATCHPAD_VERSION,
} from '../scratchpad.js';

const NOW = () => new Date('2026-08-06T10:00:00.000Z');

test('boş defter varsayılan model ile oluşur', () => {
  const pad = createScratchpad(NOW());
  assert.equal(pad.version, SCRATCHPAD_VERSION);
  assert.deepEqual(pad.strokes, []);
  assert.equal(pad.updatedAt, NOW().toISOString());
});

test('yapı bozuk/geçersiz değerler güvenli boş deftere döner', () => {
  assert.equal(normalizeScratchpad(null).strokes.length, 0);
  assert.equal(normalizeScratchpad(undefined).strokes.length, 0);
  assert.equal(normalizeScratchpad('x').strokes.length, 0);
  assert.equal(normalizeScratchpad(42).strokes.length, 0);
  assert.equal(normalizeScratchpad({ strokes: 'yok' }).strokes.length, 0);
});

test('bozuk JSON boş deftere döner, geçerli JSON normalize edilir', () => {
  assert.equal(parseScratchpadJson('{{{').strokes.length, 0);
  assert.equal(parseScratchpadJson('null').strokes.length, 0);
  const pad = parseScratchpadJson(JSON.stringify({ strokes: [{ id: 's1', tool: 'pen', color: '#000', width: 3, points: [{ x: 1.2, y: 3.8 }] }], updatedAt: 'x' }));
  assert.equal(pad.strokes.length, 1);
  assert.deepEqual(pad.strokes[0].points, [{ x: 1, y: 4 }]);
});

test('stroke başlatma nokta koordinatlarını yuvarlar', () => {
  const pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1.6, y: 2.4 } }, NOW());
  assert.equal(pad.strokes.length, 1);
  assert.deepEqual(pad.strokes[0].points, [{ x: 2, y: 2 }]);
});

test('geçersiz nokta ile stroke başlamaz', () => {
  const pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: NaN, y: 2 } }, NOW());
  assert.equal(pad.strokes.length, 0);
});

test('extendStroke son stroke a nokta ekler; yinelenen noktayı teke indirir', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1, y: 1 } }, NOW());
  pad = extendStroke(pad, 's1', { x: 2, y: 2 }, NOW());
  pad = extendStroke(pad, 's1', { x: 2, y: 2 }, NOW());
  assert.deepEqual(pad.strokes[0].points, [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
});

test('extendStroke başka id veya boş listede değişiklik yapmaz', () => {
  const base = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1, y: 1 } }, NOW());
  const same = extendStroke(base, 'baska', { x: 9, y: 9 }, NOW());
  assert.equal(same.strokes[0].points.length, 1);
  const invalid = extendStroke(base, 's1', { x: 'a', y: 1 }, NOW());
  assert.equal(invalid.strokes[0].points.length, 1);
});

test('endStroke son stroke u korur', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1, y: 1 } }, NOW());
  pad = endStroke(pad, 's1', NOW());
  assert.equal(pad.strokes[0].points.length, 1);
  const noop = endStroke(pad, 'baska', NOW());
  assert.equal(noop.strokes[0].points.length, 1);
});

test('geri al son stroke u kaldırır ve removed döner', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1, y: 1 } }, NOW());
  pad = beginStroke(pad, { id: 's2', point: { x: 5, y: 5 } }, NOW());
  const { state, removed } = undoStroke(pad, NOW());
  assert.equal(removed.id, 's2');
  assert.equal(state.strokes.length, 1);
  const empty = undoStroke(createScratchpad(NOW()), NOW());
  assert.equal(empty.removed, null);
  assert.equal(empty.state.strokes.length, 0);
});

test('ileri geri alınan stroke u geri ekler', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1, y: 1 } }, NOW());
  pad = beginStroke(pad, { id: 's2', point: { x: 5, y: 5 } }, NOW());
  const { state, removed } = undoStroke(pad, NOW());
  const redone = redoStroke(state, removed, NOW());
  assert.equal(redone.strokes.length, 2);
  assert.equal(redone.strokes[1].id, 's2');
});

test('temizle tüm stroke ları kaldırır', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 1, y: 1 } }, NOW());
  pad = clearStrokes(pad, NOW());
  assert.equal(pad.strokes.length, 0);
});

test('puan sayımı doğru', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 0, y: 0 } }, NOW());
  pad = extendStroke(pad, 's1', { x: 1, y: 1 }, NOW());
  pad = extendStroke(pad, 's1', { x: 2, y: 2 }, NOW());
  assert.equal(strokePointCount(pad), 3);
});

test('bütçe aşımında en eski stroke silinir', () => {
  let pad = createScratchpad(NOW());
  pad = beginStroke(pad, { id: 's1', point: { x: 0, y: 0 } }, NOW());
  pad = extendStroke(pad, 's1', { x: 1, y: 1 }, NOW());
  pad = beginStroke(pad, { id: 's2', point: { x: 9, y: 9 } }, NOW());
  pad = beginStroke(pad, { id: 's3', point: { x: 8, y: 8 } }, NOW());
  const trimmed = trimToBudget(pad, 2, NOW());
  assert.equal(trimmed.strokes.length, 2);
  assert.equal(trimmed.strokes[0].id, 's2');
  assert.equal(trimmed.strokes[1].id, 's3');
});

test('bütçe aşılmadıysa defter değişmez', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', point: { x: 0, y: 0 } }, NOW());
  const trimmed = trimToBudget(pad, DEFAULT_BUDGET_POINTS, NOW());
  assert.equal(trimmed, pad);
});

test('serileştirme yuvarlanmış noktalar ve sürüm içerir', () => {
  let pad = beginStroke(createScratchpad(NOW()), { id: 's1', tool: 'pen', color: '#3B5BDB', width: 4, point: { x: 1.4, y: 2.6 } }, NOW());
  const json = serializeScratchpad(pad);
  const parsed = JSON.parse(json);
  assert.equal(parsed.version, SCRATCHPAD_VERSION);
  assert.deepEqual(parsed.strokes[0].points, [{ x: 1, y: 3 }]);
  const reloaded = parseScratchpadJson(json);
  assert.equal(reloaded.strokes.length, 1);
});

test('son karalamalar listesi en yeni önce ve kuyruk sınırlı', () => {
  let list = pushRecentSketch([], 'q1');
  list = pushRecentSketch(list, 'q2');
  list = pushRecentSketch(list, 'q1');
  assert.deepEqual(list, ['q1', 'q2']);
  list = pushRecentSketch(list, 'q3', { limit: 2 });
  assert.deepEqual(list, ['q3', 'q1']);
});

test('anahtar üretimi', () => {
  assert.equal(sketchKey('q42'), 'cep2.sketch.q42');
});

test('araç durumu: seçim ve silgi', () => {
  const tool = createToolState();
  assert.equal(tool.tool, 'pen');
  const blue = selectTool(tool, { color: '#3B5BDB' });
  assert.equal(blue.color, '#3B5BDB');
  assert.equal(blue.tool, 'pen');
  const eraser = eraserTool();
  assert.equal(eraser.tool, 'eraser');
  assert.equal(eraser.width, 16);
});

test('debounce kayıt: bekleyen değer flush ile anında yazılır', async () => {
  const saved = [];
  const save = createDebouncedSave(async (value) => { saved.push(value); }, 50);
  save.schedule('a');
  save.schedule('b');
  assert.equal(save.isPending(), true);
  await save.flush();
  assert.deepEqual(saved, ['b']);
  assert.equal(save.isPending(), false);
});

test('debounce kayıt: null bekleyen değer yazılmaz', async () => {
  const saved = [];
  const save = createDebouncedSave(async (value) => { saved.push(value); }, 50);
  save.schedule(null);
  await save.flush();
  assert.deepEqual(saved, []);
});

test('debounce kayıt: iptal bekleyen değeri düşürür', async () => {
  const saved = [];
  const save = createDebouncedSave(async (value) => { saved.push(value); }, 50);
  save.schedule('x');
  save.cancel();
  assert.equal(save.isPending(), false);
  await save.flush();
  assert.deepEqual(saved, []);
});

test('debounce kayıt: hata sessizce yutulur ve zincir sürer', async () => {
  const saved = [];
  const save = createDebouncedSave(async (value) => {
    if (value === 'hata') throw new Error('boz');
    saved.push(value);
  }, 20);
  save.schedule('hata');
  await save.flush();
  save.schedule('ok');
  await save.flush();
  assert.deepEqual(saved, ['ok']);
});
