# Faz 6 — Hesap, Bulut Yedekleme ve Cihazlar Arası Senkronizasyon

Sürüm: 0.2.0 · Tarih: 2026-08-06

## 1. Kapsam

Bu faz yalnızca hesap ve senkronizasyondur:

- E-posta + şifre ile hesap oluşturma / giriş / çıkış / hesap silme
- Yerel veriden hesaba geçiş (kullanıcı onayıyla)
- Çevrimdışı değişiklikler için idempotent senkronizasyon kuyruğu
- Cihazlar arası çakışma çözüm kuralları
- Veri dışa aktarma (soru metni içermez)
- Backend şeması (Supabase/PostgreSQL) + kurulum belgeleri

Faz 6 dışı: içerik yönetim paneli, yönetici rolü, reklam/analitik, yapay zekâ,
yeni soru üretimi, sosyal özellikler, sıralama tablosu, ödeme. Soru bankası ve içerik
paketleri asla senkronize edilmez; kullanıcı verisi içerikten tamamen ayrı tutulur.

## 2. Mimari

| Dosya | Katman | Açıklama |
| --- | --- | --- |
| `src/account-core.js` | saf (Node testli) | E-posta/şifre doğrulama, durum etiketleri, ekran görünümü, hata mesajı eşlemesi |
| `src/sync-core.js` | saf (Node testli) | Kuyruk durum makinesi, idempotent eventId, çakışma kuralları, dışa aktarma, günlük ilerleme türetme |
| `src/config.js` | yapılandırma | `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` okur |
| `src/supabase-client.js` | taşıma (RN) | Yalnızca `fetch`; auth + PostgREST. Yapılandırma yoksa `not-configured` döner |
| `src/token-store.js` | saklama | Oturum tokenı. Üretim için expo-secure-store önerilir (bkz. Güvenlik) |
| `src/cloud-service.js` | servis (RN) | Kayıt/giriş/çıkış/silme, kilitli sync, yerelden hesaba aktarım, dışa aktarma |
| `src/account-screens.js` | ekran | Hesap formu, durum kartı, senkronizasyon/aktarım/dışa aktarma/silme eylemleri |
| `src/storage.js` / `src/repository.js` | veri | Yeni anahtarlar; yazma işlemlerinden kuyruğa olay ekleme |
| `src/migrations.js` | migration | v3: ayarlara `updatedAt` |
| `supabase/schema.sql` | backend | Tablolar + RLS + `apply_sync_event` + `delete_my_account` |

## 3. Yerel Veri Modeli (Faz 6 eklemeleri)

| Anahtar | İçerik |
| --- | --- |
| `cep2.account.session` | Oturum (access/refresh token, userId, email) |
| `cep2.sync.queue` | Senkronizasyon olayları dizisi |
| `cep2.sync.lock` | Eşzamanlı sync kilidi (2 dk) |
| `cep2.account.lastSyncAt` | Son başarılı senkronizasyon zamanı |
| `cep2.account.syncError` | Son senkronizasyon hatası kodu |
| `cep2.account.transferred` | Yerelden hesaba aktarım yapıldı bayrağı |
| `cep2.device.id` | Cihaz kimliği |
| `cep2.favorites.tombstones` | Silinen favoriler için soft-delete zaman damgaları |

## 4. Senkronizasyon Kuyruğu

- Her yerel değişiklik (cevap, tamamlanan deneme, favori, tekrar durumu, ayar) bir
  **olay** olarak kuyruğa eklenir; sunucuya doğrudan bağımlı değildir.
- Durumlar: `pending → uploading → synced | retry → failed`.
- `eventId` idempotence anahtarıdır: sunucu aynı `eventId` daha önce işlendiyse
  olayı tekrar uygulamaz; doğal anahtarlarla `on conflict` upsert de kopyayı engeller.
- Başarısız gönderim 30 sn / 2 dk / 5 dk geri çekilme (backoff) ile 3 deneme yapar,
  sonra `failed` olur ve hesap ekranında kullanıcıya gösterilir.
- Bağlantı gelince otomatik (uygulama açılışında güvenli) veya manuel "Şimdi senkronize et" ile gönderilir.
- İçerik paketleri kuyruğa asla dahil edilmez.

## 5. Çakışma Kuralları

- **Tamamlanmış denemeler append-only'dir**: aynı `attemptId` iki kez eklenmez; içerik
  sürümü değişse bile sonuç değiştirilmez/silinmez. Yarıda kalan denemeler yerel kalır.
- **Cevap kayıtları** benzersiz `id` ile birleştirilir; ilk kayıt korunur.
- **Favoriler** iki cihazda birleştirilir; silme `deletedAt` (soft-delete) ile yayılır.
  Uzakta silme sonrası yeniden eklenen favori kazanır.
- **İlerleme (günlük)** cevap kayıtlarından yeniden hesaplanabilir.
- **Ayarlar ve tekrar durumları** için en son `updatedAt` kazanır (latest-wins).
- Birleşim sonrası bayat kuyruk olayları temizlenir; çakışmada veri sessizce silinmez.

## 6. Yerelden Hesaba Geçiş Akışı

1. Kullanıcı hesap açar (veya giriş yapar).
2. Hesap ekranında "Yerel verileri hesaba aktar" ile onay alınır.
3. Tüm yerel kayıtlar kuyruğa eklenir (`enqueueExistingData`; aynı kayıt iki kez eklenmez).
4. Kuyruk yüklenir: deneme sonuçları → cevap kayıtları → favoriler → tekrar durumları → ayarlar.
5. Uzak veri çekilir ve yukarıdaki çakışma kurallarıyla birleştirilir.
6. Kuyruk uzlaştırılır, son senkronizasyon zamanı yazılır, `transferred` işaretlenir.
7. Aktarım sırasında hata olursa yerel veri ASLA silinmez; kullanıcı tekrar deneyebilir.

## 7. Güvenlik

- Tüm bağlantılar HTTPS (`EXPO_PUBLIC_SUPABASE_URL`).
- Backend'de Row Level Security açıktır; kullanıcı yalnızca kendi `userId` satırlarını okur/yazar.
- Yazımlar `apply_sync_event` (security definer, `auth.uid()` ile sınırlı) üzerinden yapılır;
  anon key RLS ile güvence altındadır ve gizli service-role anahtarı koda gömülmez.
- Şifre uygulamada saklanmaz; yalnızca güvenilir kimlik sağlayıcısına (Supabase Auth) gönderilir.
- Oturum tokenı `token-store.js` ile saklanır. Üretim için `expo install expo-secure-store`
  kurulup dosyadaki yönergeye göre SecureStore'a geçilmelidir (AsyncStorage varsayılanı,
  `docs/RELEASE-BLOCKERS.md`'de risk olarak işaretlendi).
- Hesap silme RPC'si kullanıcının tüm ilişkili verisini temizler; oturum istemcide silinir.

## 8. Backend Kurulumu (Supabase)

1. Supabase projesi aç (veya PostgreSQL ile eşdeğer RLS kur).
2. `supabase/schema.sql` dosyasını SQL editöründe çalıştır (tablolar, trigger'lar, RLS,
   `apply_sync_event`, `delete_my_account`).
3. `.env.example` içeriğini yerel `.env` dosyasına kopyala; gerçek `EXPO_PUBLIC_SUPABASE_URL`
   ve `EXPO_PUBLIC_SUPABASE_ANON_KEY` değerlerini gir (`.env` gitignore'da).
4. Uygulamayı yeniden başlat; Ayarlar → Hesap ve Yedekleme'den hesap aç.

**ÖNEMLİ:** Bu fazda gerçek bir Supabase projesi kurulmadığı için bağlantının çalıştığı
**İDDİA EDİLMEZ**. Yapılandırma yokken tüm bulut çağrıları `not-configured` döner ve
uygulama yalnızca yerel (misafir) çalışır. Entegrasyon testleri mock/stub'dır; gerçek
sunucu testi değildir.

## 9. Testler

- `src/__tests__/account.test.js` — e-posta/şifre doğrulama, durum, hata eşlemesi, ekran görünümü.
- `src/__tests__/sync.test.js` — kuyruk yaşam döngüsü, idempotence, backoff/retry/failed,
  çakışma kuralları (favori birleşimi + soft-delete, review/settings latest-wins,
  deneme append-only), birleşim sonrası kuyruk uzlaştırması, dışa aktarma (soru metni yok),
  günlük ilerleme türetme.

`npm test` → 108 test geçer. Gerçek backend gereksinimleri Bölüm 8'dedir.

## 10. Bilinen Sınırlamalar

- Gerçek Supabase projesi yok; şema ve taşıma doğrulanamadı (yalnızca mock/stub test).
- SecureStore kurulu değil; token AsyncStorage'da tutulur (üretim için yönergesi hazır).
- Yarım kalan denemeler senkronize edilmez (yalnızca tamamlananlar).
- Veri dışa aktarma RN `Share` ile paylaşılır; dosya olarak kaydetme için ayrı işlev gerekmez.
- `adb input` güvenilmez olduğundan cihazda UI akışı bu oturumda otomatik test edilmedi.

## 11. Faz 7'ye Bırakılan İşler

- İçerik yönetim paneli, soru yayınlama, yönetici rolleri
- Kullanıcı geri bildirim sistemi
- Google/üçüncü taraf sağlayıcı girişi, parola sıfırlama ekranı
- Üretim SecureStore geçişi ve gerçek sunucu uçtan uca testi
