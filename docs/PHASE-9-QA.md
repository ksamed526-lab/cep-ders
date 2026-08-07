# Faz 9 — Karalama Defteri QA Kontrol Listesi

Cihazda manuel doğrulama için. Her satır ya geçti (`✔`) ya da hata açıklamasıyla işaretlenir.

## Hazırlık

- [ ] Uygulama kurulur, Ayarlar → "Sorularda karalama" açıktır (varsayılan).

## Soru Ekranı (`QuizScreen`)

- [ ] Üst çubukta ✎ butonu görünür (favori yıldızının yanında).
- [ ] ✎ basınca alttan "Karalama Defteri" modalı açılır; tuval beyaz ve boştur.
- [ ] Parmakla çizim yapılır: siyah/mavi/kırmızı kalemle renkli çizgiler gelir.
- [ ] Kalınlık seçenekleri (2/4/6) değişince çizgi kalınlığı değişir.
- [ ] Silgi seçilince siler; kalemle yeniden çizilebilir.
- [ ] "Geri al" son stroke'u kaldırır; "İleri al" geri getirir.
- [ ] "Temizle" tüm tuvali boşaltır.
- [ ] Modal kapatılıp aynı soruya tekrar girildiğinde karalama geri gelir.
- [ ] Sonraki soruya geçilip geri dönülünce her sorunun karalaması ayrı saklanır.
- [ ] Modal açıkken zaman akmaz / cevap kontrolü bozulmaz (ekran kilitli değildir).

## Deneme Ekranı (`MockExamScreen`)

- [ ] Üst çubukta ✎ butonu görünür (işaret ▲ butonunun yanında).
- [ ] Modal açıkken **kalan süre akmaya devam eder** (kritik).
- [ ] Denemede çizim/kayıt/gelme davranışı soru ekranıyla aynı çalışır.
- [ ] Deneme sırasında farklı sorulara geçilince her sorunun karalaması ayrı gelir.
- [ ] Denemeyi bitirip teslim edince karalamalar kaybolmaz (sorulara bağlı kalır).

## Ayarlar

- [ ] "Sorularda karalama" kapatılınca soru ve deneme ekranlarında ✎ butonu kaybolur.
- [ ] Tekrar açılınca buton ve karalamalar geri gelir.
- [ ] "Tüm karalamaları sil" onay ile çalışır; sonrası soru ekranında boş tuval döner.

## Kalıcılık / Sınırlar

- [ ] Uygulama tamamen kapatılıp açıldığında son sorunun karalaması durur.
- [ ] Tek soruya çok uzun süre çizilirse eski stroke'lar silinir (8.000 nokta limiti) — uygulama çökmez.
- [ ] Karalamalar buluta yedeklenmez; hesap dışa aktarımı karalama içermez.

## Otomasyon (komut satırı)

```bash
npm test                                # 130/130 beklendi
npx expo export --platform android      # temiz bundle beklendi
```
