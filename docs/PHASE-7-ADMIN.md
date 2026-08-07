# Faz 7 — İçerik Yönetim Paneli (Admin)

**Durum: TAMAMLANDI** (yerel mod üzerinde doğrulandı; canlı Supabase kimlik bilgileri olmadan yerel mod çalışır.)

## Amaç

Cep Ders uygulamasının soru / deneme / güncel bilgi içeriğini üreten, inceleyen ve Faz 5 manifest formatında
yayınlayan web tabanlı İçerik Yönetim Paneli. Panel, mobil uygulama koduna dokunmaz; çıktıyı Faz 5 paket
formatında (`content/packages/*.v*.json` + `content-manifest.json` + zip bundle) üretir ve bu çıktı
`scripts/validate-content.mjs` ve `src/packages.js` ile doğrulanmıştır.

## Klasör

```
content-panel/
  package.json          express + adm-zip; react 19 + vite 6 + TS
  vite.config.ts        dev proxy: /api → http://localhost:5174
  server/
    config.js           local / supabase mod seçimi (5174)
    validation.js       Faz 5 + validate-content.mjs kurallarının karşılığı
    local-repo.js       yerel JSON deposu (scrypt şifre, oturum, audit)
    supabase-repo.js    Supabase adaptörü (auth uçları; tablo metotları planlandı)
    publish.js          yayın hattı: paketleme, checksum, manifest, zip
    seed.js / seed-data.js  120 soruluk pilot banka + 5 deneme + 3 kullanıcı
    routes/             auth, questions, exams, current-info, bugs, publish, meta
  src/                  React uygulaması (TS)
  tests/                node --test (32 test)
```

## Kurulum ve Çalıştırma

```bash
cd content-panel
npm install
npm run seed        # pilot veri: 120 soru, 5 deneme, 6 güncel, 3 kullanıcı
npm run dev         # Vite (5173) + API (5174)
# üretim:
npm run build       # dist/ üretilir; node server/index.js hem SPA'yi hem API'yi sunar (5174)
```

Yerel modda kullanıcılar (seed şifreleri):

| Rol     | E-posta                 | Şifre               |
| ------- | ----------------------- | ------------------- |
| admin   | `admin@cepders.local`   | `CepDers-Admin-2026` |
| editor  | `editor@cepders.local`  | `CepDers-Editor-2026` |
| user    | `user@cepders.local`    | `CepDers-User-2026`  |

## Modlar

- **Yerel mod (varsayılan):** `.env` yoksa panel JSON dosya deposunu (`content-panel/data/db.json`)
  kullanır. Üretim öncesi test/onay için uygundur.
- **Supabase modu:** `content-panel/.env` içine `SUPABASE_URL`, `SUPABASE_ANON_KEY`
  (ve yayın/rol için `SUPABASE_SERVICE_ROLE_KEY`) yazılınca otomatik etkinleşir.
  Şema: `supabase/schema.sql` (Faz 6 şeması + Faz 7 eklentisi). Oturum ve rol yönetimi çalışır;
  tablo metotları (soru/deneme/güncel) supabase-repo.js içinde **bilinçli olarak henüz tamamlanmamıştır**
  — canlı yapılandırma olmadan yanlış iddia üretmeyelim.

## Roller ve Yetkiler

| Yetenek                      | admin | editor | user |
| ---------------------------- | :---: | :----: | :--: |
| Soru oluştur / düzenle       | ✔     | ✔      | —    |
| Soruyu incelemeye sun        | ✔     | ✔      | —    |
| Soruyu onayla / reddet       | ✔     | —      | —    |
| Yayınlanmış soruyu arşivle / düzeltmeye al | ✔ | — | — |
| Deneme taslağı oluştur/doldur | ✔    | ✔      | —    |
| Denemeyi onayla              | ✔     | —      | —    |
| Güncel bilgi CRUD            | ✔     | ✔      | —    |
| Yayınla (Faz 5 paket üret)   | ✔     | —      | —    |
| Denetim kaydını gör          | ✔     | —      | —    |
| Yayınlanmış içerik gör / hata bildir | ✔ | ✔ | ✔ |

Roller, Supabase şemasında `profiles.role` + RLS politikalarıyla zorunludur; yerel modda
`users.role` ile karşılanır.

## Yayın Hattı (Publish Pipeline)

1. Sorular/güncel bilgiler **onaylandıktan** sonra deneme `build` ile soru bankasından doldurulur
   (blueprint dağılımı) ve deneme onaylanır.
2. Yayın isteği → sunucu **tam doğrulama** çalıştırır (`server/validation.js`, `scripts/validate-content.mjs`
   kurallarının birebir karşılığı). Hata varsa yayın **durur** ve hata listesi döner (dry-run aynı yolu kullanır).
3. Başarılıysa: paket JSON'u `data/published/{packageId}.v{version}.json`, `data/published/content-manifest.json`
   (Faz 5 formatıyla birebir, `fnv1a` checksum) ve `data/bundles/content_v{version}.zip` üretilir.
4. Tüm işlemler `audit_log`'a yazılır.

Yayın sırasında denemenin referans verdiği sorular ve seçilen güncel bilgiler pakete **otomatik eklenir**.

## Doğrulama

```bash
cd content-panel
npm test            # 32/32 (doğrulama kuralları + API akışları)
npm run build       # TS/Vite üretim derlemesi
node server/index.js + manuel UI akışı (bkz. docs/QA-CHECKLIST.md)
```

Kök proje doğrulamaları bozulmamalıdır:

```bash
cd ..  # repo kökü
npm test                # mobil + Faz 6 testleri
npm run validate:content
npx expo export --platform android   # 619 modül
```

## Supabase Şeması Eklentisi

`supabase/schema.sql` içinde Faz 7:

- `profiles.role` → `admin | editor | user` (check kısıtı)
- `content_questions`, `content_exams`, `content_current_info`, `content_packs`, `content_reviews`,
  `bug_reports`, `audit_log`
- RLS politikaları (admin tam yetki; editor draft/review yönetir, onaylayamaz; user yalnızca published görür + bug raporu)
- RPC'ler: `is_admin()`, `is_editor()`, `set_user_role()`, `write_audit()`

## Bilinen Sınırlamalar

- Canlı Supabase kimlik bilgileri yok → Faz 7 yerel mod deposuyla doğrulanmıştır.
- `src/packages.js` MODULE_TYPELESS uyarısı zararsız (paket.json `"type"` içermiyor).
- Native release build Java/JDK eksikliği nedeniyle hâlâ engelli (panelden bağımsız).
