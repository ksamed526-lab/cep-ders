# Faz 9 — Karalama Defteri (Scratchpad)

**Durum: TAMAMLANDI** (saf mantık testleri + JS bundle doğrulandı; native Android build Java
olmadığı için bu turda yapılamadı, `npx expo export --platform android` ile JS tarafı doğrulandı.)

## Amaç

Soru çözme (Faz 2 `QuizScreen`) ve tam deneme (Faz 3 `MockExamScreen`) ekranlarına, soru bazında
yerel (AsyncStorage) saklanan, parmakla çizim yapılabilen bir **karalama katmanı** eklemek.
Kullanıcı işlem yaparken hesap makinesi veya kağıt gerekmeden kenara not alabilir; karalama soruya
bağlı kalır, uygulama kapatılsa da geri gelir. Senkronizasyon yoktur — karalamalar yalnızca cihazdadır.

## Veri Modeli

Soru bazında anahtar: `cep2.sketch.{questionId}` → JSON:

```
{
  "version": 1,
  "strokes": [
    {
      "id": "l8x9y-k3j2h",
      "tool": "pen" | "eraser",
      "color": "#302A36",
      "width": 4,
      "points": [{ "x": 12, "y": 30 }, ...]
    }
  ],
  "updatedAt": "ISO-8601"
}
```

- Nokta koordinatları serileştirmede **tam sayıya yuvarlanır** (`Math.round`); ardışık aynı noktalar
  teke indirilir.
- Puan (nokta) limiti **8.000**: aşılınca en eski stroke'lar silinir (`trimToBudget`).
- `cep2.recentSketches` → en son karalama yapılan **20 soru kimliği** (kuyruk, en yeni üstte).
- Bozuk JSON / yanlış yapı okunursa güvenli boş deftere dönülür (`parseScratchpadJson`).

## Klasör Yapısı

```
src/scratchpad.js                            saf mantık (motor + storage bağımsız)
src/__tests__/scratchpad.test.js             node:test (22 test)
src/components/scratchpad/ScratchPad.js      Skia çizim yüzeyi
src/components/scratchpad/ScratchPadModal.js araç çubuğu + modal + debounce'lu kayıt
```

## Mimari Kararlar

- **Motor bağımsız çekirdek:** model, yuvarlama, geri/ileri, temizle, bütçe, son-karalamalar listesi
  ve debounce `src/scratchpad.js` içinde **Skia ve AsyncStorage olmadan** yazıldı. Çizim bileşenleri
  yalnızca bu fonksiyonları çağırır; testler motor/depolama kurmadan koşar.
- **Depolama repository üzerinden:** ekranların aksine `ScratchPadModal` doğrudan `repository`'yi
  kullanır (`getScratchpad` / `saveScratchpad`). Ekranlara yeni veri prop'u eklemek yerine modal
  kendi yükünü toplar; `screens.js`'teki "ekran props alır, AsyncStorage kullanmaz" kuralı korunur.
- **Debounce'lu kayıt:** her dokunuş değişikliği AsyncStorage'a yazılmaz; `createDebouncedSave`
  (700 ms) ile son durum kaydedilir. Modal kapanırken `flush()` çağrılarak bekleyen kayıt tamamlanır
  (soru değişmeden kayıt kaçmaz).
- **Deneme süresi etkilenmez:** `MockExamScreen`'in zamanlayıcısı (`getRemainingMs`) modal'dan
  bağımsızdır; karalama açıkken süre akmaya devam eder.
- **Ayar bayrağı:** `settings.scratchpadEnabled` (varsayılan `true`) kapalıysa soru/deneme
  ekranlarında ✎ butonu ve modal render edilmez. Ayarlar'da anahtar + "Tüm karalamaları sil".
- **Silgi:** `blendMode="clear"` ile çizim katmanında siler (arka plan beyaz View üzerinde).
- **Tek noktalı stroke:** nokta sayısı 1 ise `Circle` ile nokta olarak çizilir (tek dokunuş kaybolmaz).

## Arayüz

- `QuizScreen` / `MockExamScreen` üst çubuğunda ✎ butonu (favori/işaret butonunun yanında).
- Modal: başlık + kapat, renkler (siyah/mavi/kırmızı), silgi geçişi, kalınlık seçenekleri,
  Geri al / İleri al / Temizle, 320px yüksekliğinde beyaz tuval.
- Ayarlar: "Sorularda karalama" anahtarı + "Tüm karalamaları sil" (onay ile).
- Türkçe etiketler, tüm dokunulabilir öğelerde `accessibilityLabel`.

## Doğrulama

```bash
npm test                                # 130/130 (108 eski + 22 yeni scratchpad)
npx expo export --platform android      # 875 modül, temiz bundle
```

Faz 1-8 dosyalarına yalnızca eklemeler yapıldı (yeni import/prop/bölüm); mevcut davranış değişmedi.

## Bilinen Sınırlamalar

- Native Android çalışma anı (Skia çizim, touch) Java/JDK eksikliği nedeniyle bu ortamda
  doğrulanamadı; `expo export` ile derleme hatasız.
- MVP'de pan/zoom yok; tuval sabit boyutlu (görev kapsamı dışı).
- Karalamalar buluta senkronize edilmez (bilinçli tasarım; hesap dışa aktarımı soru metni içermez,
  karalama verisi de dahil edilmez).
