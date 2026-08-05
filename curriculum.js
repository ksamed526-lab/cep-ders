// Resmi test basliklari OSYM 2026 KPSS Lisans kilavuzundan alinmistir.
// Alt basliklar calisma planidir; OSYM'nin resmi soru dagilimi degildir.
export const curriculum = [
  { id: 'turkce', name: 'Turkce', exam: 'Genel Yetenek', topics: ['Sözcükte anlam', 'Cümlede anlam', 'Paragraf', 'Dil bilgisi', 'Anlatim bozuklugu'] },
  { id: 'matematik', name: 'Matematik', exam: 'Genel Yetenek', topics: ['Temel kavramlar', 'Problemler', 'Oran-oranti', 'Sayisal mantik', 'Geometri'] },
  { id: 'tarih', name: 'Tarih', exam: 'Genel Kultur', topics: ['Ilk Turk devletleri', 'Osmanli tarihi', 'Milli Mücadele', 'Atatürk ilkeleri', 'Cagdas Türk ve dünya tarihi'] },
  { id: 'cografya', name: 'Türkiye Cografyasi', exam: 'Genel Kultur', topics: ['Fiziki cografya', 'Nüfus ve yerlesme', 'Ekonomik cografya', 'Bölgeler', 'Dogal afetler'] },
  { id: 'vatandaslik', name: 'Temel Yurttaslik Bilgisi', exam: 'Genel Kultur', topics: ['Anayasa', 'Yasama', 'Yürütme', 'Yargi', 'Idare hukuku'] },
  { id: 'guncel', name: 'Güncel Konular', exam: 'Genel Kultur', topics: ['Türkiye gündemi', 'Dünya gündemi', 'Bilim ve kültür', 'Sosyoekonomik gelismeler'] },
];

export const cards = [
  { id: 'tr-1', subject: 'Turkce', topic: 'Paragraf', q: 'Paragrafta ana düsünceyi bulmak icin önce neye odaklanilir?', a: 'Yazarin bütün paragraf boyunca savundugu temel yargiya. Yardimci düsünceler bu yargiyi destekler.', source: 'Özgün kart · OSYM 2026 GY basligi' },
  { id: 'tr-2', subject: 'Turkce', topic: 'Cümlede anlam', q: '“Bu karar, beklenmedik bir gelismeye yol acti.” cümlesindeki anlam iliskisi nedir?', a: 'Neden-sonuc iliskisi. Karar neden, gelisme sonuçtur.', source: 'Özgün kart · GY Turkce' },
  { id: 'ma-1', subject: 'Matematik', topic: 'Problemler', q: 'Bir sayinin %20 artirilmasi ile %20 azaltılması arasindaki net degisim nedir?', a: 'Baslangic sayisinin %4 altina iner. 1.20 x 0.80 = 0.96.', source: 'Özgün kart · GY Matematik' },
  { id: 'ma-2', subject: 'Matematik', topic: 'Oran-oranti', q: 'Dogru orantida bir degisken iki katina cikarsa digeri ne olur?', a: 'Diger degisken de iki katina cikar. Sabit oran korunur.', source: 'Özgün kart · GY Matematik' },
  { id: 'ta-1', subject: 'Tarih', topic: 'Milli Mücadele', q: 'Misak-i Milli hangi mecliste kabul edilmistir?', a: 'Son Osmanli Mebusan Meclisi tarafindan kabul edilmistir.', source: 'Özgün kart · GK Tarih' },
  { id: 'ta-2', subject: 'Tarih', topic: 'Atatürk ilkeleri', q: 'Devletin ekonomik hayata gerektiğinde müdahalesini savunan ilke hangisidir?', a: 'Devletçilik.', source: 'Özgün kart · GK Tarih' },
  { id: 'co-1', subject: 'Türkiye Cografyasi', topic: 'Fiziki cografya', q: 'Türkiye’de yükseltinin batidan doguya artmasi hangi sonucu dogurur?', a: 'Doguda sicaklik ortalamalarinin genellikle daha düsük olmasina katkida bulunur.', source: 'Özgün kart · GK Cografya' },
  { id: 'co-2', subject: 'Türkiye Cografyasi', topic: 'Ekonomik cografya', q: 'Tarim ürünlerinin cesitliliginde etkili olan temel faktörler nelerdir?', a: 'Iklim, yer sekilleri, toprak ve sulama kosullari.', source: 'Özgün kart · GK Cografya' },
  { id: 'va-1', subject: 'Temel Yurttaslik Bilgisi', topic: 'Yasama', q: 'Türkiye Büyük Millet Meclisinin temel görevlerinden biri nedir?', a: 'Kanun koymak, degistirmek ve kaldirmak.', source: 'Özgün kart · GK Vatandaslik' },
  { id: 'va-2', subject: 'Temel Yurttaslik Bilgisi', topic: 'Anayasa', q: 'Hukuk devleti ilkesinin temel güvencesi nedir?', a: 'Kamu gücünün hukukla sinirlanmasi ve yargi denetimine tabi olmasi.', source: 'Özgün kart · GK Vatandaslik' },
  { id: 'gu-1', subject: 'Güncel Konular', topic: 'Bilim ve kültür', q: 'Güncel konu kartlari neden tarih etiketiyle takip edilmelidir?', a: 'Bilgi ve görevler degisebildigi için kartin güncelligi ve kaynagi kontrol edilmelidir.', source: 'Özgün kart · Güncel konular' },
  { id: 'tr-3', subject: 'Turkce', topic: 'Dil bilgisi', q: 'Fiilimsi nedir?', a: 'Fiilden türeyen ancak cümlede isim, sifat veya zarf görevinde kullanilan sözcüktür.', source: 'Özgün kart · GY Turkce' },
  { id: 'ma-3', subject: 'Matematik', topic: 'Sayisal mantik', q: 'Bir dizide kural ararken ilk hangi düzenli iliskiler kontrol edilir?', a: 'Ardisik farklar, oranlar ve tek-cift konum iliskileri.', source: 'Özgün kart · GY Matematik' },
  { id: 'ta-3', subject: 'Tarih', topic: 'Ilk Türk devletleri', q: 'Türklerde kurultay kavrami neyi ifade eder?', a: 'Devlet islerinin görüsüldügü danisma meclisini.', source: 'Özgün kart · GK Tarih' },
  { id: 'co-3', subject: 'Türkiye Cografyasi', topic: 'Nüfus ve yerlesme', q: 'Nüfus yogunlugu hangi iki temel büyüklükle hesaplanir?', a: 'Toplam nüfusun yüzölçümüne bölünmesiyle hesaplanir.', source: 'Özgün kart · GK Cografya' },
  { id: 'va-3', subject: 'Temel Yurttaslik Bilgisi', topic: 'Yargi', q: 'Hukuk devleti için yargi bagimsizligi neden gereklidir?', a: 'Kamu gücünün ve hak ihlallerinin tarafsiz bir denetime tabi olmasi için.', source: 'Özgün kart · GK Vatandaslik' },
  { id: 'gu-2', subject: 'Güncel Konular', topic: 'Sosyoekonomik gelismeler', q: 'Güncel bir ekonomik veri karti hangi ek bilgiyle sunulmalidir?', a: 'Verinin tarihi, kurumu ve mümkünse resmi kaynak baglantisi ile.', source: 'Özgün kart · Güncel konular' },
];
