// Faz 6 — hesap katmanı testleri (node:test, saf).
// Gerçek sunucu testi DEĞİLDİR: auth istekleri supabase-client'ta yalnızca yapılandırma
// varsa çalışır; burada yalnızca saf doğrulama/durum mantığı doğrulanır.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNT_STATUSES, normalizeEmail, validateEmail, validatePassword,
  validateCredentials, mapAuthError, accountStatusLabel, buildAccountView,
} from '../account-core.js';

test('e-posta normalizasyonu küçük harfe çevirir ve boşluğu temizler', () => {
  assert.equal(normalizeEmail('  Ornek@Posta.COM '), 'ornek@posta.com');
  assert.equal(normalizeEmail(undefined), '');
});

test('e-posta doğrulama hataları', () => {
  assert.equal(validateEmail(''), 'E-posta gerekli.');
  assert.equal(validateEmail('abc'), 'Geçerli bir e-posta girin.');
  assert.equal(validateEmail('a@b'), 'Geçerli bir e-posta girin.');
  assert.equal(validateEmail('ornek@posta.com'), null);
});

test('şifre doğrulama en az 6 karakter ister', () => {
  assert.equal(validatePassword(''), 'Şifre gerekli.');
  assert.equal(validatePassword(null), 'Şifre gerekli.');
  assert.equal(validatePassword('12345'), 'Şifre en az 6 karakter olmalı.');
  assert.equal(validatePassword('123456'), null);
});

test('validateCredentials alan hatalarını döndürür', () => {
  const bad = validateCredentials({ email: 'x', password: '1' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);
  const good = validateCredentials({ email: '  A@B.com ', password: '123456' });
  assert.equal(good.ok, true);
  assert.equal(good.email, 'a@b.com');
});

test('durumlar sabittir ve etiketleri tanımlıdır', () => {
  assert.ok(ACCOUNT_STATUSES.includes('signed-in'));
  assert.ok(ACCOUNT_STATUSES.includes('syncing'));
  assert.equal(accountStatusLabel('signed-in'), 'Hesap bağlı');
  assert.equal(accountStatusLabel('guest'), 'Misafir');
});

test('bilinen hatalar Türkçe mesaja çevrilir; bilinmeyen varsayılanı kullanır', () => {
  assert.ok(mapAuthError('network').includes('İnternet'));
  assert.ok(mapAuthError('auth').includes('şifre'));
  assert.ok(mapAuthError('not-configured').includes('yapılandırılmamış'));
  assert.ok(mapAuthError('gizemli').includes('Beklenmeyen'));
});

test('buildAccountView kuyruk özetini hesaplar', () => {
  const view = buildAccountView({
    status: 'signed-in',
    email: 'a@b.com',
    lastSyncAt: '2026-08-06T10:00:00.000Z',
    queue: [
      { status: 'pending' }, { status: 'pending' }, { status: 'retry' },
      { status: 'failed' }, { status: 'synced' },
    ],
    transferred: true,
  });
  assert.equal(view.pending, 2);
  assert.equal(view.retry, 1);
  assert.equal(view.failed, 1);
  assert.equal(view.queueCount, 5);
  assert.equal(view.transferred, true);
  assert.equal(view.lastSyncAt, '2026-08-06T10:00:00.000Z');
});
