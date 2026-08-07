# Cep Ders 0.2.0 — Release Dokümanı (Faz 15)

Tarih: 2026-08-07 · Durum: **YAYINLANDI + UÇTAN UCA DOĞRULANDI**

## Özet

v0.2.0, debug anahtarıyla imzalanmış (v0.1.2 ile aynı imza) release APK olarak derlendi,
GitHub Releases'e yüklendi ve emülatörde 0.1.2 → 0.2.0 uçtan uca güncelleme akışı test edildi.

## Sürümler

| Kalem | Değer |
| ----- | ----- |
| Paket | `com.mavikare.cepders` |
| versionCode | 5 |
| versionName | 0.2.0 |
| minSdk / targetSdk | 24 / 36 |
| APK boyutu | 108.498.930 bayt (~103,5 MB) |
| SHA256 | `E0684ED8FFB4E998F83443EE39E12B1464A1880306CB3BE8270CC657FCEC4956` |
| İmza | Android Debug · SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` |

## İmza kararı

v0.1.2'nin GitHub APK'sı `android/app/debug.keystore` (CN=Android Debug) ile imzalıydı.
Yükseltme akışının kırılmaması (imza uyumsuzluğu = "Uygulama yüklenemedi") için v0.2.0 da
aynı debug anahtarıyla imzalandı. `keystore/cep-ders-release.keystore` (CN=Mavikare) üretildi
ve yedeklendi ancak **kullanılmadı** — mevcut kurulumlarda güncellemeyi kırardı.
Detay: `docs/RELEASE-SIGNING.md`.

## Yapılan işlemler

1. `android/key.properties` + `build.gradle` release signing (key.properties okuyan blok).
2. Sürüm tutarlılığı: package.json 0.2.0, app.json vc5/0.2.0, build.gradle vc5/0.2.0, update.json 0.2.0.
3. `assembleRelease` başarılı; apksigner ile imza doğrulandı (v0.1.2 ile birebir aynı).
4. APK kopyalandı: `releases/cep-ders-v0.2.0.apk`.
5. `gh release create v0.2.0` → asset `cep-ders.apk` (indirme linki 200, digest GitHub'da).
6. Git: tüm değişiklikler main'e push edildi; keystore/key.properties/releases repoda değil.
7. Emülatörde uçtan uca güncelleme testi (aşağıda).

## Güncelleme akışı doğrulaması (emülatör)

Sıralı adımlar ve sonuçlar:

1. 0.1.2 (vc3) kurulu iken "Güncelle" → **"Güncelleme var — Cep Ders 0.2.0 sürümü hazır."**
2. "İndir ve kur" → APK indirildi, sistem paket yükleyici açıldı
   (ilk seferde "unknown apps" izin ekranı; izin verildi).
3. "Update" → kurulum tamamlandı: `installerPackageName=com.google.android.packageinstaller`,
   `originatingPackageName=com.mavikare.cepders`, **versionCode 5 / versionName 0.2.0**,
   `dataDir` korundu (veri kaybı yok), imza aynı.
4. "Open" → uygulama açıldı; tekrar "Güncelle" → **"Güncel — Cep Ders için yeni sürüm bulunamadı."**

Kritik düzeltme: `updates/update.json` GitHub'da **UTF-8 BOM** ile kayıtlıydı; bu,
uygulamanın `response.json()` çağrısını bozuyor ve "Güncelleme kontrol edilemedi"
(`manifest-invalid`) hatasına yol açıyordu. Dosya BOM'suz olarak yeniden commit edildi.
(`raw.githubusercontent.com` CDN önbelleği kısa süre eski sürümü servis eder.)

## İçerik ve özellikler

- 0.1.2'den bu yana: "Hesap ve Yedekleme" ayarı, içerik sürümü gösterimi,
  koyu tema, karalama defteri, tam deneme akışı (Faz 14'te doğrulandı).
- Güncelleme kontrolü manifest'i doğrudan GitHub üzerinden okur
  (`updates/update.json`, 0.2.0).

## Notlar

- Emülatörde görünen "unknown apps" izin engeli normal Android davranışıdır
  (uygulama dışı kaynaktan kurulum). Kullanıcı ilk güncellemede izin verir.
- Release asset adı `cep-ders.apk`; `update.json`'daki `apkUrl`
  `releases/latest/download/cep-ders.apk` ile eşleşir.
- Gelecek sürümde ürün anahtarına geçiş, mevcut kurulumlarda temiz kurulum gerektirir
  (bkz. `docs/RELEASE-SIGNING.md`).
