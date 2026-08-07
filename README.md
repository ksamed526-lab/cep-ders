# Cep Ders
KPSS, YKS ve dil calisanlarina yonelik, internetsiz de kullanilabilen mikro tekrar kartlari.

Tamamlanan: kart cevabini acma, zor/biliyorum akisi ve son kart konumunun AsyncStorage ile saklanmasi.

KPSS kapsamasi `curriculum.js` icindedir. Resmi ust basliklar 2026 KPSS Lisans kilavuzundan kontrol edilmistir:

- https://www.osym.gov.tr/2026-kamu-personel-secme-sinavi-kpss-lisans-basvurularin-alinmasi
- https://dokuman.osym.gov.tr/pdfdokuman/2026/KPSS/LISANS/kilavuz_Ld01072026.pdf

OSYM ayrintili alt konu/soru dagilimi garantisi vermedigi icin uygulama alt basliklari calisma planidir; resmi sinav vaadi olarak sunulmaz. Kartlar özgündür ve yayin evi soru bankalarindan kopyalanmamistir.

4-8. sinif tarih/sosyal bilgiler kapsamasi `history-curriculum.js` icindedir. Uygulama icindeki sinif filtreleri:

- 4-7. sinif: MEB Sosyal Bilgiler tarih ekseni ve Kültür ve Miras/Ortak Mirasimiz temalari
- 8. sinif: MEB T.C. Inkılap Tarihi ve Atatürkçülük üniteleri

Resmi kitaplar EBA uzerinden incelenebilir:

- https://www.eba.gov.tr/arama?q=4.s%C4%B1n%C4%B1f%20sosyal%20bilgiler%20ders%20kitab%C4%B1
- https://www.eba.gov.tr/arama?q=5.s%C4%B1n%C4%B1f%20sosyal%20bilgiler%20ders%20kitab%C4%B1
- https://www.eba.gov.tr/arama?q=6.s%C4%B1n%C4%B1f%20sosyal%20bilgiler%20ders%20kitab%C4%B1
- https://www.eba.gov.tr/arama?q=7.s%C4%B1n%C4%B1f%20sosyal%20bilgiler%20ders%20kitab%C4%B1
- https://www.eba.gov.tr/arama?q=8.s%C4%B1n%C4%B1f%20ink%C4%B1lap%20tarihi%20ve%20atat%C3%BCrk%C3%A7%C3%BCl%C3%BCk%20ders%20kitab%C4%B1

PDF dosyalari uygulamaya kopyalanmaz; telifli sayfa, görsel veya soru metni yeniden yayinlanmaz.

## Icerik Yonetim Paneli

`content-panel/` klasoru, uygulamanin soru/deneme/guncel bilgi icerigini ureten, inceleyen ve Faz 5 manifest
formatinda yayinlayan web tabanli paneldir (React + Vite + TypeScript, Express backend, Supabase + yerel mod).

```bash
cd content-panel
npm install
npm run seed    # pilot veri: 120 soru, 5 deneme, 6 guncel, 3 kullanici
npm run dev     # 5173 (arayuz) + 5174 (API); supabase .env yoksa yerel modda calisir
```

Yerel mod kullanicilari: `admin@cepders.local` (admin), `editor@cepders.local` (editor),
`user@cepders.local` (user). Sifreler `server/seed.js` icindedir.

Detay: `docs/PHASE-7-ADMIN.md`, kalite kontrolleri: `content-panel/docs/QA-CHECKLIST.md`.

## Karalama Defteri (Faz 9)

Soru cozme ve tam deneme ekranlarindaki `✎` butonuyla parmakla cizim yapilabilir. Karalamalar soru
bazinda cihazda saklanir (`src/scratchpad.js` saf mantik + `@shopify/react-native-skia` cizim yuzeyi);
deneme suresi karalama acikken akmaya devam eder. Ayarlar'dan kapatilabilir ve tum karalamalar
silinebilir. Detay: `docs/PHASE-9-SCRATCHPAD.md`, QA: `docs/PHASE-9-QA.md`.

Sonraki adimlar: kart destesi olusturma, SM-2 tekrar algoritmasi, JSON/CSV ice aktarma, arama, sesli telaffuz ve erisilebilirlik ayarlari.
