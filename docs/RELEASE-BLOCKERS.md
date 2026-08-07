# Cep Ders 0.2.0 — Release Blocker Raporu

Tarih: 2026-08-06 · Faz 4 (ilk yayın adayı kontrolü) çıktısı

Aşağıdaki maddeler ilk yayından önce çözülmesi gereken engellerdir. **Düşük kaliteli
soru üretilmedi; katalog yalnızca gerçekten hazır içerikle yayınlanmalıdır.**

## 1. İçerik yetersizliği (BLOKER)

| Kalem | Mevcut | Yayın hedefi | Fark |
| ----- | ------ | ------------ | ---- |
| Yayınlanabilir soru (`status: published`) | 0 | ~2.400 (20 deneme × 120) | −2.400 |
| Tam deneme (`status: published`) | 0 | 20 | −20 |
| Güncel bilgi sorusu (doğrulanmış, kaynaklı) | 0 (1 fikstür) | aylık paket | eksik |

- Mevcut 6 soru `draft` durumdadır; editör onayı olmadan `published`'a alınmadı.
- Mevcut 1 deneme (`mock-001`) `draft` + fikstürdür; yayın kataloğuna **girmez**
  (uygulama zaten yalnızca `status !== 'archived'` kayıtları listeler; katalog boş
  kaldığında anlaşılır boş durum gösterilir — çökme yok).
- 20 deneme hedefine ulaşmak için özgün, kaynaklı ve doğrulanmış içerik üretimi gerekir;
  onaylanmamış/üretilmiş içerik eklenmedi.

## 2. Release imzası (BLOKER)

- `android/app/build.gradle` release build'i hâlâ **debug keystore** ile imzalanıyor.
- Kurulum adımları: `docs/RELEASE-SIGNING.md`. Gerçek keystore oluşturulmadı ve
  gizli bilgi repoya yazılmadı.
- Mağaza imzalama (Google Play App Signing) ayrıca yapılandırılmalıdır.

## 3. Android build ortamı (BLOKER — ortam eksik)

- `java` (JDK) bu makinede kurulu değil; `.\gradlew.bat assembleRelease` çalıştırılamadı.
- JDK 17 kurulup `ANDROID_HOME` doğrulandıktan sonra komut tekrar çalıştırılmalıdır.
- JS tarafı `npx expo export --platform android` ile doğrulanmıştır (606 modül, hata yok).

## 4. İçerik paket manifesti (BLOKER değil, hazırlık)

- `content/packages/manifest.example.json` gerçek sayılarla güncellendi (6 soru, 1 deneme,
  1 güncel fikstür); paket dağıtım sistemi Faz 5'te kurulacak; `checksum` paketleme
  adımında üretilecek.

## 5. Doğrulanmış güncel bilgi (BLOKER)

- Güncel bilgiler klasöründe yalnızca şema fikstürü var (`currentStatus: fixture`);
  gerçek ve kaynaklı (tarih + kurum + bağlantı) güncel bilgi paketi gerekiyor.
- Doğrulanmamış güncel bilgi eklenmedi.

## 6. Manuel cihaz testi (BLOKER — ortam eksik)

- Emülatör/cihaz yok; UI akışları export (bundle) + otomatik testlerle doğrulandı.
- İlk yayından önce gerçek cihazda smoke test yapılmalıdır (açılış, soru testi,
  tam deneme, otomatik teslim, çevrimdışı, güncelleme akışı).

## 7. Faz 6 — hesap/senkronizasyon (yayın öncesi kontrol)

- **Backend yapılandırılmadı**: `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  dolu değil → hesap özelliği "not-configured" olarak kapalı çalışır, uygulama yerel
  (misafir) modda hatasız çalışır. Kurulum: `docs/PHASE-6-ACCOUNT-SYNC.md` + `supabase/schema.sql`.
- **Oturum tokenı AsyncStorage'da**: `expo-secure-store` kurulu olmadığı için `token-store.js`
  varsayılan AsyncStorage kullanır. Üretim dağıtımından önce SecureStore'a geçilmeli
  (dosyadaki yönerge hazır).
- **Gerçek sunucu entegrasyonu test edilmedi**: şema ve taşıma mock/stub testlerle
  doğrulandı; canlı Supabase projesi kurulmadan senkronizasyon iddiası yok.

## Yayın için hazır olanlar (engel değil)

- Sürüm tutarlılığı: `package.json` 0.2.0, `app.json` 0.2.0 (versionCode 4),
  `build.gradle` 0.2.0 (versionCode 4), `updates/update.json` 0.2.0.
- Manifest izinleri sadeleştirildi: yalnızca `INTERNET` + `REQUEST_INSTALL_PACKAGES`.
- Gizlilik ve içerik politikaları oluşturuldu (`PRIVACY.md`, `CONTENT-POLICY.md`).
- Güncelleme sistemi anlaşılır hata durumlarıyla güncellendi (ağ/manifest/indirme ayrımı).
- İçerik doğrulama ve otomatik testler geçiyor (46/46).
