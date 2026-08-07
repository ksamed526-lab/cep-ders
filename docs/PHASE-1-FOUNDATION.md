# Faz 1 — İçerik Altyapısı (Foundation)

Tarih: 2026-08-06 · Kapsam: yalnızca veri yapısı + doğrulama + dokümantasyon

## 1. Faz 1 amacı

Soru, ders, konu, deneme ve güncel bilgi içeriklerinin ileride güvenilir şekilde yönetilebilmesi
için temel veri yapısını ve doğrulama altyapısını kurmak. Bu fazda uygulama çalışma zamanına
(ders kartları, soru ekranı, deneme motoru) hiçbir değişiklik yapılmaz; `content/` deposu henüz
uygulama tarafından okunmaz.

## 2. İçerik klasör yapısı

```
content/
  curriculum/   Ders ve konu ağacı (çalışma planı)
  exams/        Sınav tanımları (yapı sürümü, süre, bölüm, puanlama)
  questions/    Çoktan seçmeli sorular (şema README + taslak örnekler)
  mocks/        Tam deneme kayıtları (blueprint referanslı)
  current/      Güncel bilgiler: kurallar, aylık paketler, fikstürler
  packages/     İçerik paketi manifestleri
  archive/      Kullanımdan kaldırılan içerik (silinmez)
```

## 3. Sınav veri modeli

`content/exams/kpss-ortaogretim.json` — 2024 KPSS Ortaöğretim yapısı başlangıç referansıdır
ve **değişmez resmî yapı olarak sunulmaz**:

- Genel Yetenek 60 + Genel Kültür 60 = 120 soru, 130 dakika
- Türkçe 30, Matematik 30, Tarih 27, Coğrafya 18, Vatandaşlık 9, Güncel Bilgiler 6
- Net: `doğru - yanlış / 4`

Alanlar: `id, title, examType, cycle, structureVersion, baselineSource, durationMinutes,
totalQuestionCount, sections, subjects, scoring, verifyOnNewGuide`. Yıl bilgisi zorunlu
değildir (`cycleYear` isteğe bağlı). `verifyOnNewGuide` — 2026 KPSS Ortaöğretim kılavuzu
yayımlandığında yapı yeniden doğrulanmalı ve `structureVersion` artırılmalıdır.

## 4. Soru veri modeli

`content/questions/README.md` içinde tam şema; özet:

- Alanlar: `id, version, examId, sectionId, subjectId, topicId, type, prompt, options,
  correctOptionId, explanation, difficulty, tags, source, status, createdAt, updatedAt`
- `options`: tam 5 seçenek; her biri sabit `id` (A–E) + `text`
- `source`: `{ institution, title, url, publishedAt, accessedAt }` — `published` sorularda zorunlu
- Güncel bilgiler ek alanları: `factDate, validFrom, validUntil, reviewBy, currentStatus`
- Durumlar: `draft → review → published → (corrected | archived)`
- Mevcut kart sistemindeki kartlar otomatik olarak soruya çevrilmez; yanlış seçenek tahmini yapılmaz

Taslak örnekler: `content/questions/kpss-ortaogretim.samples.json` (5 özgün draft soru).

## 5. Deneme veri modeli

`content/mocks/kpss-ortaogretim.mock-001.draft.json` — tek taslak deneme kaydı (yapı doğrulama
fikstürü, 5 soru referanslı). Alanlar: `id, examId, type, title, sequence, questionIds,
durationMinutes, blueprintVersion, contentVersion, difficultyProfile, status, publishedAt,
updatedAt`. Tam deneme motoru ve deneme ekranı bu fazın kapsamı dışındadır.

## 6. Güncel bilgi kuralları

`content/current/README.md` içinde yazılıdır; özet:

- Her bilgi tarih ve kaynak içermeli; birincil/resmî kaynak tercih edilmeli
- Haber metni kopyalanmamalı; soru metni özgün yazılmalı
- Eski bilgiler silinmez, `archive/` altına taşınır ve `currentStatus: "expired"` işaretlenir
- Geçerlilik süresi dolan bilgi aktif testlerde kullanılmaz
- Aylık paketler hâlinde yönetilir
- Güncel bilgi soruları resmî sınav sorusu gibi sunulmaz
- Doğrulanmamış gerçek güncel bilgi eklenmez; şema gösterimi `currentStatus: "fixture"` ile yapılır

## 7. İçerik doğrulama komutu

```bash
npm run validate:content
```

`scripts/validate-content.mjs` (saf Node.js, bağımlılık yok). Kontroller:

- Tüm `content/**/*.json` okunabilirlik
- Kimlik benzersizliği (sınav, ders, konu, soru, deneme)
- Her soru tam 5 seçenek; seçenek kimlikleri/metinleri tekrarsız
- `correctOptionId` seçenekler arasında mı
- Ders/konu/bölüm/sınav referans bütünlüğü
- Soru kökü ve açıklama boş değil mi
- Yayınlanmış sorularda kaynak zorunlu
- Güncel bilgi sorularında tarih alanları zorunlu
- Deneme soru referansları geçerli; `difficultyProfile` toplamı 1
- Aynı soru metni tekrarı
- Sınav `totalQuestionCount` ↔ bölüm ↔ ders toplamları uyumu
- Hata durumunda çıkış kodu 1; başarıda özet çıktı

## 8. İçerik yayınlama akışı (plan)

1. İçerik JSON'ları düzenlenir (soru: `draft` → `review`)
2. `npm run validate:content` — sıfır hata zorunlu
3. Onay sonrası `status: "published"` ve kaynak tamamlanır
4. Deneme kaydı `questionIds` ile blueprint'e bağlanır
5. Paket manifesti güncellenir (`content/packages/`)
6. Sonraki fazlarda paket uygulamaya doğrulanmış şekilde yüklenir
7. Eski içerik silinmez; `archive/` altına taşınır

Bu akış Faz 2/3'te uygulamaya bağlanana kadar veri katmanında uygulanır.

## 9. Mevcut kart sisteminin legacy durumu

`curriculum.js` ve içindeki kart dizisi mevcut MVP kart akışının parçasıdır ve **legacy**
kabul edilir. `App.js` bu dosyayı import ettiği için Faz 1'de değiştirilmez/silinmez.
Yeni KPSS veri modeli yalnızca `content/` deposunda yaşar; gelecekte kontrollü bir migration
ile kart sistemi yeni modele taşınabilir (bkz. Faz 3).

## 10. Faz 2'de yapılacaklar

- Soru ekranı (çoktan seçmeli, tek soru akışı)
- `content/` verisini uygulama tarafında okuma/indeksleme katmanı (offline-first)
- Soru havuzundan rastgele test üretimi
- `validate:content` çıktısını CI'da (GitHub Actions vb.) çalıştırma
- Güncel bilgi paketlerinin uygulama içi listelenmesi (okuma modu)

## 11. Faz 3'te yapılacaklar

- Tam deneme motoru (süre, bölüm akışı, optik cevap anahtarı, net hesabı `doğru - yanlış/4`)
- Gerçek soru bankası üretimi (özgün; kaynaklı)
- Deneme raporu ve istatistik
- Hesap, bulut yedekleme, senkronizasyon ve backend bağlantısı
- Legacy kart sisteminin yeni modele migration'ı
- İçerik paket dağıtımı (`packages/` manifestlerinin tüketimi)

## 12. Bilinen sınırlamalar

- Faz 1'de içerik sayısı minimumdur; yalnızca veri modelini gösterecek taslaklar vardır
- `content/` henüz uygulama çalışma zamanı tarafından okunmaz
- 2026 KPSS Ortaöğretim kılavuzu yayımlandığında sınav yapısı yeniden doğrulanmalıdır
- Örnek sorular taslaktır (`draft`); yayına alınmadan önce içerik editörü onayı gerekir
- Güncel bilgi fikstürü gerçek bilgi değildir (`currentStatus: "fixture"`)
- Validator arşivde yalnızca JSON okunabilirlik kontrolü yapar (kasıtlı)
- Emülatör/cihaz testi bu fazda yapılmamıştır (çalışma zamanı değişmediği için gerek görülmedi)
