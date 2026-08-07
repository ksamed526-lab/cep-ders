# QA Kontrol Listesi — İçerik Yönetim Paneli

Her kod değişikliğinden sonra (ve yayın öncesi) aşağıdaki kontrolleri yürüt.

## Otomasyon (tek komut)

```bash
cd content-panel
npm test     # doğrulama kuralları + API akışları (32 test)
npm run build # TS/Vite üretim derlemesi — hatasız bitmeli
```

Kök proje kontrolleri (panel değişikliği mobil kodu etkilememeli):

```bash
cd ..  # repo kökü
npm test                # mobil + Faz 6 testleri geçmeli
npm run validate:content  # 0 hata / 0 uyarı
```

## Kurulum ve Giriş

- [ ] `npm install` temiz; `npm run seed` → 120 soru, 5 deneme, 6 güncel, 3 kullanıcı
- [ ] `npm run dev` → 5173'te arayüz, `/api` → 5174
- [ ] `npm run build` + `node server/index.js` → 5174'te SPA + API birlikte sunulur
- [ ] admin/editor/user ile giriş; yanlış şifre → 401 mesajı

## Roller

- [ ] user: menüde soru ekleme/inceleme/yayın/denetim yok
- [ ] editor: soru oluşturup incelemeye sunabilir; onaylayamaz, yayınlayamaz
- [ ] admin: onaylama, arşivleme, yayın, denetim erişimi var

## Soru Akışı

- [ ] Yeni soru: ders/konu, kök, 5 seçenek, doğru cevap, açıklama, zorluk, kaynak (yayın için zorunlu)
- [ ] Eksik/geçersiz alan → 422 + hata listesi (yayın için kaynak zorunluluğu uygulanır)
- [ ] draft → "İncelemeye Sun" → review → admin "Onayla" → published
- [ ] reddetme: yorum zorunlu; soru draft'a döner
- [ ] published → "Düzeltmeye Al" → corrected; archived arşivde
- [ ] Filtreler: durum / ders / metin araması

## CSV / JSON İçe Aktarma

- [ ] İçe aktarma sonrası tüm soruların konusu (subjectId/topicId) tanımlı
- [ ] Yapısal hatalar tek tek raporlanır; kısmi başarı durumunda hata listesi döner

## Deneme Oluşturucu

- [ ] Taslak oluştur → "Bankadan Doldur" (POST /api/exams/:id/fill) → blueprinte uygun soru seçimi (120 soru)
- [ ] Yeterli onaylı soru yoksa bütünlük hatası (deneme yayınlanamaz)
- [ ] Yayın akışı: draft → admin "Yayınla" (POST /api/exams/:id/publish); bütünlük bozuksa 422
- [ ] Deneme listesi her kayıtta bütünlük raporu gösterir

## Güncel Bilgiler

- [ ] CRUD + "İncelemeye Sun" (PATCH status) → admin onay/red/arşiv
- [ ] `subjectId` sabit `guncel-bilgiler`; `factDate`/`validFrom` zorunlu
- [ ] Yayına dahil edilebilir (pakete aktif current referansları eklenir)

## Yayın Merkezi (yalnızca admin)

- [ ] Yayınlanmış denemeler seçilir; güncel bilgiler dahil edilir; paket kimliği/sürümü girilir
- [ ] "Önizleme (dry-run)" aynı doğrulama yolunu çalıştırır (POST /api/publish/dry-run)
- [ ] Doğrulama hatası varsa yayın durur; hata listesi görünür
- [ ] Başarılı yayın: `data/published/{packageId}.v{version}.json`, `content-manifest.json`, zip üretilir
- [ ] `scripts/validate-content.mjs` ve `src/packages.js` ile çıktı uyumlu
- [ ] Aynı paket+sürüm tekrar yayınlanamaz (semver yükseltme gerekir)

## Hata Bildirimleri ve Denetim

- [ ] user bildirim oluşturabilir; admin durum değiştirir (open → in_progress → fixed → closed)
- [ ] Denetim kaydında oturum açma, onay, yayın, arşiv işlemleri görünür

## Uçtan Uca Senaryo

- [ ] editor: 5 yeni soru yaz → incelemeye sun; 1 yeni güncel bilgi ekle → incelemeye sun
- [ ] admin: soruları onayla, güncel bilgiyi onayla, denemeyi onayla
- [ ] admin: dry-run → temiz; gerçek yayın → manifest/bundle listelenir
- [ ] user: published içeriği görür; hata bildirimi gönderir
