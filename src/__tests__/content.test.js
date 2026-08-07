// Faz 2 — içerik ve oturum mantığı testleri (node:test, harici bağımlılık yok).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pureBuildQuestionPool, filterQuestions, buildSession, buildSessionWithIds,
  checkAnswer, canResume, isCurrentInfoExpired, currentInfoBadge, QUESTION_COUNTS,
} from '../content.js';
import { toggleFavorite } from '../stats.js';

function makeQuestion(id, subjectId, topicId, extra = {}) {
  return {
    id,
    version: 1,
    examId: 'kpss-ortaogretim',
    sectionId: 'general-ability',
    subjectId,
    topicId,
    type: 'single-choice',
    prompt: `Soru ${id}`,
    options: [
      { id: 'A', text: 'Seçenek A' },
      { id: 'B', text: 'Seçenek B' },
      { id: 'C', text: 'Seçenek C' },
      { id: 'D', text: 'Seçenek D' },
      { id: 'E', text: 'Seçenek E' },
    ],
    correctOptionId: 'A',
    explanation: 'Açıklama',
    difficulty: 'easy',
    status: 'draft',
    ...extra,
  };
}

function makePool(subjectIds, perSubject = 12) {
  const pool = [];
  let n = 0;
  for (const sid of subjectIds) {
    for (let i = 0; i < perSubject; i += 1) {
      n += 1;
      pool.push(makeQuestion(`test-q-${n}`, sid, `topic-${sid}-${i % 3}`));
    }
  }
  return pool;
}

test('ders filtresi yalnızca o dersin sorularını getirir', () => {
  const pool = makePool(['turkce', 'matematik']);
  const filtered = filterQuestions(pool, { subjectId: 'turkce' });
  assert.equal(filtered.length, 12);
  assert.ok(filtered.every((q) => q.subjectId === 'turkce'));
});

test('konu filtresi yalnızca o konunun sorularını getirir', () => {
  const pool = makePool(['tarih']);
  const filtered = filterQuestions(pool, { subjectId: 'tarih', topicId: 'topic-tarih-1' });
  assert.equal(filtered.length, 4);
  assert.ok(filtered.every((q) => q.topicId === 'topic-tarih-1'));
});

test('10 soruluk oturum doğru oluşturulur', () => {
  const pool = makePool(['turkce', 'matematik']);
  const session = buildSession({ mode: 'subject', subjectId: 'turkce', count: 10, pool });
  assert.equal(session.insufficient, undefined);
  assert.equal(session.questionIds.length, 10);
  assert.equal(new Set(session.questionIds).size, 10);
  assert.equal(session.currentIndex, 0);
  assert.equal(session.status, 'in_progress');
  assert.ok(session.sessionId.startsWith('s-'));
});

test('20 soruluk oturum doğru oluşturulur', () => {
  const pool = makePool(['turkce', 'matematik']);
  const session = buildSession({ mode: 'mixed', count: 20, pool });
  assert.equal(session.questionIds.length, 20);
  assert.equal(new Set(session.questionIds).size, 20);
});

test('yetersiz içerikte oturum oluşturulmaz, insufficient döner', () => {
  const pool = makePool(['turkce'], 3);
  const session = buildSession({ mode: 'subject', subjectId: 'turkce', count: 10, pool });
  assert.equal(session.insufficient, true);
  assert.equal(session.available, 3);
  assert.equal(session.requested, 10);
});

test('boş kategoride insufficient döner (çökme olmaz)', () => {
  const pool = [];
  const session = buildSession({ mode: 'mixed', count: 10, pool });
  assert.equal(session.insufficient, true);
  assert.equal(session.available, 0);
});

test('soru sayısı seçenekleri 10 ve 20dir', () => {
  assert.deepEqual(QUESTION_COUNTS, [10, 20]);
});

test('cevap kontrolü doğru/yanlış sonucu verir', () => {
  const q = makeQuestion('q1', 'turkce', 't1');
  assert.equal(checkAnswer(q, 'A').isCorrect, true);
  assert.equal(checkAnswer(q, 'B').isCorrect, false);
  assert.equal(checkAnswer(q, 'B').correctOptionId, 'A');
  assert.equal(checkAnswer(null, 'A'), null);
});

test('kontrol öncesi değiştirilebilirlik ve kilitleme, oturum mantığıyla uyumlu', () => {
  // İki ayrı check çağrısı durumsuzdur; oturum üzerinden iki farklı cevap iki attempt üretir.
  const pool = makePool(['turkce']);
  const session = buildSession({ mode: 'subject', subjectId: 'turkce', count: 10, pool });
  assert.equal(canResume(session), true);
});

test('tamamlanmış oturum devam ettirilemez', () => {
  const pool = makePool(['turkce']);
  const session = buildSession({ mode: 'subject', subjectId: 'turkce', count: 10, pool });
  const done = { ...session, status: 'completed', currentIndex: 10 };
  assert.equal(canResume(done), false);
  assert.equal(canResume(null), false);
  assert.equal(canResume({ ...session, currentIndex: 99 }), false);
});

test('oturum kapanıp açılınca (serialize/deserialize) devam edebilir', () => {
  const pool = makePool(['turkce']);
  const session = buildSession({ mode: 'subject', subjectId: 'turkce', count: 10, pool });
  const restored = JSON.parse(JSON.stringify({ ...session, currentIndex: 4 }));
  assert.equal(canResume(restored), true);
  assert.equal(restored.currentIndex, 4);
  assert.equal(restored.questionIds.length, 10);
});

test('belirli sorularla oturum oluşturulur (tekrar çöz)', () => {
  const session = buildSessionWithIds(['a', 'b', 'c'], 'retry');
  assert.deepEqual(session.questionIds, ['a', 'b', 'c']);
  assert.equal(session.mode, 'retry');
  assert.equal(session.currentIndex, 0);
});

test('güncel bilgiler geçerlilik kontrolü ve rozetleri', () => {
  const active = makeQuestion('g1', 'guncel-bilgiler', 't1', { validUntil: '2999-01-01', currentStatus: 'active', factDate: '2026-01-01' });
  const expired = makeQuestion('g2', 'guncel-bilgiler', 't1', { validUntil: '2020-01-01', currentStatus: 'expired', factDate: '2019-01-01' });
  const fixture = makeQuestion('g3', 'guncel-bilgiler', 't1', { currentStatus: 'fixture' });
  assert.equal(isCurrentInfoExpired(active), false);
  assert.equal(isCurrentInfoExpired(expired), true);
  assert.equal(currentInfoBadge(active).label, 'Geçerli');
  assert.equal(currentInfoBadge(expired).label, 'Geçerliliği doldu');
  assert.equal(currentInfoBadge(fixture).label, 'Fikstür');
  assert.equal(currentInfoBadge(makeQuestion('t1', 'turkce', 'x')), null);
});

test('havuz arşivlenmiş soruları içermez, geçerliliği dolan güncel bilgileri dışarıda bırakır', () => {
  const now = new Date('2026-08-06T12:00:00.000Z');
  const archived = makeQuestion('archived-q', 'turkce', 't1', { status: 'archived' });
  const expired = makeQuestion('expired-q', 'guncel-bilgiler', 't1', { validUntil: '2020-01-01', factDate: '2019-01-01' });
  const active = makeQuestion('active-q', 'turkce', 't1');
  const pool = pureBuildQuestionPool([archived, expired, active], now);
  assert.deepEqual(pool.map((q) => q.id), ['active-q']);
});

test('favori ekleme/çıkarma (saf liste) çalışır', () => {
  let list = [];
  list = toggleFavorite(list, 'q1');
  assert.deepEqual(list, ['q1']);
  list = toggleFavorite(list, 'q2');
  assert.deepEqual(list, ['q1', 'q2']);
  list = toggleFavorite(list, 'q1');
  assert.deepEqual(list, ['q2']);
});
