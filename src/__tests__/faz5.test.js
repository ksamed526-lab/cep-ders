// Faz 5 — arama/filtreleme ve günlük hedef/seri testleri (node:test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText, matchesQuery, filterQuestions } from '../search.js';
import {
  localDayKey, getTodayCount, getTodayMinutes, computeStreak, lastStudyDay, last7Days,
} from '../stats.js';
import { migrateData, CURRENT_SCHEMA_VERSION } from '../migrations.js';

function q(id, subjectId = 'turkce', topicId = 'paragraf', extra = {}) {
  return {
    id, version: 1, examId: 'kpss-ortaogretim', sectionId: 'general-ability',
    subjectId, topicId, type: 'single-choice', prompt: `Soru ${id} metni`,
    options: ['A', 'B', 'C', 'D', 'E'].map((o) => ({ id: o, text: `S ${o}` })),
    correctOptionId: 'A', explanation: 'x', difficulty: 'medium', status: 'draft',
    ...extra,
  };
}

test('Türkçe karakter normalizasyonu büyük/küçük harf farkını yok eder', () => {
  assert.equal(normalizeText('İSTANBUL'), 'istanbul');
  assert.equal(normalizeText('IŞIKLAR'), 'isiklar');
  assert.equal(normalizeText('ÇİĞDEM ÜNÜ'), 'cigdem unu');
  assert.equal(normalizeText('ĞÖÜŞI'), 'gousi');
  assert.equal(matchesQuery('Yazım ve Noktalama', 'yazim'), true);
  assert.equal(matchesQuery('Yazım ve Noktalama', 'NOKTALAMA'), true);
  assert.equal(matchesQuery('Türkiye coğrafyası', 'cografya'), true);
  assert.equal(matchesQuery('Türkiye', 'fransa'), false);
});

test('arama: birden çok parça ve kaynak kurumu', () => {
  const questions = [
    q('q1', 'turkce', 'paragraf'),
    q('q2', 'matematik', 'problemler', { source: { institution: 'ÖSYM' } }),
  ];
  const res = filterQuestions(questions, { query: 'soru q1' });
  assert.deepEqual(res.map((x) => x.id), ['q1']);
  const res2 = filterQuestions(questions, { query: 'osym' });
  assert.deepEqual(res2.map((x) => x.id), ['q2']);
});

test('ders ve konu filtreleri çalışır', () => {
  const questions = [
    q('q1', 'turkce', 'paragraf'),
    q('q2', 'turkce', 'dil-bilgisi'),
    q('q3', 'matematik', 'problemler'),
  ];
  assert.deepEqual(filterQuestions(questions, { subjectId: 'turkce' }).map((x) => x.id), ['q1', 'q2']);
  assert.deepEqual(filterQuestions(questions, { subjectId: 'turkce', topicId: 'paragraf' }).map((x) => x.id), ['q1']);
});

test('yanlışlarım, favorilerim ve tekrar zamanı filtreleri', () => {
  const questions = [q('q1'), q('q2'), q('q3'), q('q4')];
  assert.deepEqual(filterQuestions(questions, { scope: 'wrong', wrongIds: ['q2'] }).map((x) => x.id), ['q2']);
  assert.deepEqual(filterQuestions(questions, { scope: 'favorites', favoriteIds: ['q1', 'q4'] }).map((x) => x.id), ['q1', 'q4']);
  assert.deepEqual(filterQuestions(questions, { scope: 'due', dueIds: ['q3'] }).map((x) => x.id), ['q3']);
});

test('güncel bilgiler filtresi geçerlilik tarihine göre ayıklanır; arşiv gizlenir', () => {
  const now = new Date('2026-08-06T12:00:00.000Z');
  const questions = [
    q('g1', 'guncel-bilgiler', 'turkiye-gundemi', { validUntil: '2999-01-01', factDate: '2026-08-01', currentStatus: 'active' }),
    q('g2', 'guncel-bilgiler', 'turkiye-gundemi', { validUntil: '2020-01-01', factDate: '2019-01-01', currentStatus: 'expired' }),
    q('g3', 'guncel-bilgiler', 'turkiye-gundemi', { validUntil: '2999-01-01', status: 'archived' }),
    q('n1', 'turkce', 'paragraf'),
  ];
  const res = filterQuestions(questions, { scope: 'current', now });
  assert.deepEqual(res.map((x) => x.id), ['g1']);
  // Tümü kapsamında arşiv görünmez
  const all = filterQuestions(questions, { scope: 'all', now });
  assert.ok(!all.some((x) => x.id === 'g3'));
  assert.ok(all.some((x) => x.id === 'g2'));
});

test('zorluk ve kaynak kurum filtresi', () => {
  const questions = [q('q1', 'turkce', 'paragraf', { difficulty: 'easy' }), q('q2', 'turkce', 'paragraf', { difficulty: 'hard', source: { institution: 'MEB' } })];
  assert.deepEqual(filterQuestions(questions, { difficulty: 'hard' }).map((x) => x.id), ['q2']);
  assert.deepEqual(filterQuestions(questions, { sourceInstitution: 'meb' }).map((x) => x.id), ['q2']);
});

// ---------------- GÜNLÜK HEDEF / SERİ ----------------

function attempt(questionId, answeredAt, durationMs = 60000, isCorrect = true) {
  return { attemptId: `a-${questionId}`, questionId, selectedOptionId: 'A', isCorrect, answeredAt, durationMs, wasSkipped: false, contentVersion: '0.1.0' };
}

test('localDayKey cihazın yerel saatini kullanır (gece yarısı sınırı)', () => {
  const before = new Date(2026, 7, 6, 23, 50); // 6 Ağustos 23:50 (yerel)
  const after = new Date(2026, 7, 7, 0, 30); // 7 Ağustos 00:30 (yerel)
  assert.equal(localDayKey(before), '2026-08-06');
  assert.equal(localDayKey(after), '2026-08-07');
  assert.notEqual(localDayKey(before), localDayKey(after));
});

test('bugün sayacı ve dakika hesabı yerel tarihe göre', () => {
  const now = new Date(2026, 7, 6, 15, 0);
  const attempts = [
    attempt('q1', new Date(2026, 7, 6, 9, 0).toISOString(), 120000),
    attempt('q2', new Date(2026, 7, 5, 23, 59).toISOString(), 180000),
  ];
  assert.equal(getTodayCount(attempts, now), 1);
  assert.equal(getTodayMinutes(attempts, now), 2);
});

test('seri: bugün ve dün çalışılınca korunur; gece yarısı bozulmaz', () => {
  const now = new Date(2026, 7, 6, 0, 30); // 6 Ağustos 00:30
  const attempts = [
    attempt('q1', new Date(2026, 7, 5, 23, 0).toISOString()), // dün 23:00
    attempt('q2', new Date(2026, 7, 5, 10, 0).toISOString()),
    attempt('q3', new Date(2026, 7, 4, 10, 0).toISOString()),
  ];
  // 5 Ağustos ve 4 Ağustos çalışıldı; bugün (6.) henüz yok → seri 2 gündür ve KORUNUR
  assert.equal(computeStreak(attempts, now), 2);
});

test('seri boş kayıtta 0; kopunca sıfırlanır', () => {
  const now = new Date(2026, 7, 6, 12, 0);
  assert.equal(computeStreak([], now), 0);
  const kopuk = [attempt('q1', new Date(2026, 7, 1, 10, 0).toISOString())];
  assert.equal(computeStreak(kopuk, now), 0);
});

test('son çalışma tarihi ve son 7 gün özeti', () => {
  const now = new Date(2026, 7, 6, 12, 0);
  const attempts = [
    attempt('q1', new Date(2026, 7, 6, 9, 0).toISOString()),
    attempt('q2', new Date(2026, 7, 3, 9, 0).toISOString()),
  ];
  assert.equal(lastStudyDay(attempts), '2026-08-06');
  const week = last7Days(attempts, now);
  assert.equal(week.length, 7);
  assert.equal(week[6].day, '2026-08-06');
  assert.equal(week[6].count, 1);
  assert.equal(week[3].day, '2026-08-03');
  assert.equal(week[3].count, 1);
  assert.equal(week[0].day, '2026-07-31');
});

// ---------------- MIGRATION ----------------

test('migration idempotenttir ve mevcut sonuçları korur', () => {
  const settings = { dailyGoal: 30 };
  const first = migrateData({ schemaVersion: 1, settings });
  assert.equal(first.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(first.settings.dailyGoal, 30);
  assert.equal(first.settings.dailyGoalMinutes, 0);
  // Tekrar çalıştırma hata vermez, değerleri değiştirmez
  const second = migrateData({ schemaVersion: first.schemaVersion, settings: first.settings });
  assert.equal(second.settings.dailyGoal, 30);
  assert.equal(second.settings.dailyGoalMinutes, 0);
  assert.equal(second.schemaVersion, CURRENT_SCHEMA_VERSION);
});

test('mevcut dakika hedefi migration sırasında korunur', () => {
  const migrated = migrateData({ schemaVersion: 1, settings: { dailyGoalMinutes: 15 } });
  assert.equal(migrated.settings.dailyGoalMinutes, 15);
});
