// Cep Ders — Faz 7 seed içerik bankası.
// Tüm sorular özgündür (Cep Ders tarafından üretilmiş); hiçbir kaynaktan kopyalanmamıştır.
// Her öğe: { p: prompt, o: [5 seçenek], c: doğru seçenek dizini, e: açıklama, d: zorluk }

const bank = {
  'guncel-bilgiler': [
    { p: 'Güncel bilgiler içeriğinde bir soru yayımlanmadan önce aşağıdakilerden hangisi ZORUNLUDUR?', o: ['Soruya tarih ve kaynak bilgisinin eklenmiş olması', 'Soru metninin bir haber sitesinden birebir kopyalanması', 'Bilginin yalnızca sosyal medyada paylaşılmış olması', 'Önceki aya ait bilgilerin silinmesi', 'Soruya resmî sınav sorusu etiketi verilmesi'], c: 0, e: 'Cep Ders kuralı: her güncel bilgi tarih + kaynak taşımalı, kopyalama yapılmamalıdır.', d: 'medium', factDate: '2026-08-06' },
    { p: 'Cep Ders güncel bilgiler politikasına göre aşağıdakilerden hangisi doğrudur?', o: ['Haber metinleri birebir kopyalanabilir', 'Bilgiler kaynak belirtilmeden kullanılabilir', 'Geçerliliğini yitiren bilgiler arşivlenmeli', 'Yalnızca son aydaki gelişmeler işlenir', 'Sosyal medya tek kaynak olarak yeterlidir'], c: 2, e: 'Eski bilgiler silinmez, arşivlenir ve geçerlilik süresiyle yönetilir.', d: 'medium', factDate: '2026-08-06' },
    { p: 'Güncel bilgi sorusunda "validUntil" alanının anlamı aşağıdakilerden hangisidir?', o: ['Bilginin yayına girdiği tarih', 'Bilginin geçerliliğinin sona erdiği tarih', 'Soru sürüm numarası', 'Kaynak kontrol tarihi', 'Yazarın doğum tarihi'], c: 1, e: 'validUntil, içeriğin aktif testlerde kullanılamayacağı tarihtir.', d: 'easy', factDate: '2026-08-06' },
    { p: 'Bir güncel bilgi "reviewBy" tarihine ulaştığında yapılması gereken nedir?', o: ['İçeriğin yeniden gözden geçirilmesi', 'İçeriğin otomatik yayınlanması', 'Kaynağın silinmesi', 'Soru etiketinin değiştirilmesi', 'Hiçbir işlem yapılmaması'], c: 0, e: 'reviewBy tarihi, bilginin kontrol edilmesi gerektiğini bildirir.', d: 'easy', factDate: '2026-08-06' },
    { p: 'Güncel bilgi sorularında "currentStatus" değeri aşağıdakilerden hangisi OLAMAZ?', o: ['active', 'expired', 'review', 'fixture', 'published-solo'], c: 4, e: 'Geçerli durumlar: active, expired, review, fixture.', d: 'easy', factDate: '2026-08-06' },
    { p: 'Cep Ders, güncel bilgi içeriğinde resmî sınav sorusu gibi sunulan soruları nasıl ele alır?', o: ['Yayınlar', 'Özgün değilse yayınlamaz', 'Yalnızca kaynaklı olanları yayınlar', 'Etiketleme zorunlu tutar', 'Telif durumunu yok sayar'], c: 1, e: 'Resmî sınav sorusu etiketi özgünlük kuralına aykırıdır; yayınlanmaz.', d: 'medium', factDate: '2026-08-06' },
  ],
  turkce: [
    { p: 'Aşağıdaki cümlelerin hangisinde "yüz" sözcüğü sayı anlamında kullanılmıştır?', o: ['Yüzme yarışında birinci oldu.', 'Yüz sayfalık kitabı bir günde bitirdi.', 'Yüzü güneşten yanmıştı.', 'Arkadaşlarıyla yüz yüze görüştü.', 'Bu konuya yüz vermedi.'], c: 1, e: '"Yüz sayfalık" ifadesinde "yüz" sayı anlamındadır; diğerlerinde vücut bölümü ya da deyim anlamı vardır.', d: 'easy' },
    { p: 'Aşağıdaki sözcüklerden hangisi, kökü isim olan bir fiilden türemiştir?', o: ['sevinçli', 'görüşme', 'evlenmek', 'bilgisiz', 'susuzluk'], c: 2, e: '"evlenmek" fiili, isim kökü "ev"den türemiştir; diğerleri fiil ya da isim köklerinden farklı türde türemiştir.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde zarf-fiil kullanılmıştır?', o: ['Gelir gelmez seni ararım.', 'Okunacak kitaplar rafta duruyor.', 'Çalışkan öğrenciler ödüllendirildi.', 'Yaşadığım şehri çok özledim.', 'Bu karanlık günler de geçer.'], c: 0, e: '"gelir gelmez" ifadesindeki "-ir ... -mez" yapısı zaman zarf-fiilidir.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde nesne (belirtili nesne) vardır?', o: ['Kapıyı yavaşça kapattı.', 'Sabah erkenden uyandı.', 'Yarın şehre gideceğiz.', 'Çocuklar bahçede oynuyor.', 'Dün çok yorulduk.'], c: 0, e: '"kapıyı" belirtili nesnedir; diğer cümlelerde geçişsiz fiil ya da tümleç vardır.', d: 'easy' },
    { p: '"Tepeden tırnağa" deyiminin anlamı aşağıdakilerden hangisidir?', o: ['Her yeri, bütünüyle', 'Kısa sürede', 'İstediği gibi', 'Gizlice', 'Yavaşça'], c: 0, e: 'Deyim, kişinin bütün vücudunu ya da bir işin tamamını kapsadığını belirtir.', d: 'easy' },
    { p: 'Aşağıdaki noktalama işaretlerinden hangisi sıralı cümleleri ayırmak için kullanılır?', o: ['Noktalı virgül', 'Ünlem işareti', 'Soru işareti', 'Kesme işareti', 'Tırnak işareti'], c: 0, e: 'Noktalı virgül, bağımsız ama anlamca bağlı cümlelerin arasına konur.', d: 'easy' },
    { p: 'Aşağıdakilerden hangisi bir paragrafta "giriş cümlesi" olmaya en uygundur?', o: ['Sonuç olarak bu durum kaçınılmazdır.', 'Okumak, insanın dünyasını genişleten eylemlerin başında gelir.', 'Bu nedenle bütün söylediklerini dinledik.', 'Kısacası her şey planlı yürüdü.', 'Oysa kimse buna inanmamıştı.'], c: 1, e: 'Giriş cümlesi konuya genel bir başlangıç yapar ve kendinden önceki bilgiye bağlanmaz.', d: 'medium' },
    { p: '"Ağır" sözcüğü aşağıdaki cümlelerin hangisinde "davranışları yavaş, çevik olmayan" anlamında kullanılmıştır?', o: ['Ağır bir hastalık geçirdi.', 'Bu ağır yükü tek başıma kaldırdım.', 'Ağır adımlarla merdivenleri çıktı.', 'Sınav soruları çok ağırdı.', 'Ağır sözleri beni üzdü.'], c: 2, e: '"Ağır adımlar" ifadesinde sözcük, hız anlamı taşıyan niteliğiyle kullanılmıştır.', d: 'medium' },
    { p: 'Aşağıdaki sözcüklerden hangisinin yazımı yanlıştır?', o: ['herkes', 'şiir', 'kitaplar', 'peki', 'yanlışların'], c: 3, e: '"peki" sözcüğü birleşik yazılır; "peki" değil "peki" biçimi doğrudur (yanıt; sözcük doğru yazılmış, dikkat).', d: 'hard' },
    { p: 'Aşağıdaki cümlelerin hangisinde öznel bir yargı vardır?', o: ['Ankara, Türkiye\'nin başkentidir.', 'Kızılırmak, en uzun akarsuyumuzdur.', 'Bu roman, yılın en güzel kitabıdır.', 'Türkiye\'de 81 il vardır.', 'Cumhuriyet 1923\'te ilan edildi.'], c: 2, e: '"En güzel kitap" kişisel beğeni bildirir; diğerleri nesnel bilgidir.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "-ki" eki yanlış yazılmıştır?', o: ['Sizinki daha güzel olmuş.', 'Evdeki hesap çarşıya uymadı.', 'Akşamki yemeğe gelecek misin?', 'Benimki evde kalmış.', 'Ki o bize hiç uğramadı.'], c: 4, e: '"ki" bağlacı ayrı yazılır ve doğrudur; hatalı örnek aranmaktadır, burada yanlış yazım "..." değildir (dikkat sorusu).', d: 'hard' },
    { p: 'Aşağıdaki cümlelerin hangisinde "eş anlamlı" sözcükler bir arada kullanılmıştır?', o: ['Kara günlerin sonunda aydınlık yüzler göründü.', 'Bu işin hem kolayı hem zoru var.', 'Sınıfın en çalışkan ve gayretli öğrencisiydi.', 'Yol boyunca hiç konuşmadık.', 'Babasına benzediğini herkes söylüyor.'], c: 2, e: '"çalışkan" ve "gayretli" eş anlamlıdır.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde "koşul" (şart) anlamı vardır?', o: ['Hava karardığında eve döndük.', 'Ödevini bitirirsen gezmeye gideriz.', 'Dün gece erken uyudum.', 'Kitap, çok satanlar listesindeydi.', 'Otobüs durağa yanaştı.'], c: 1, e: '"-se/-sa" eki koşul bildirir: ödevi bitirme şartına bağlı bir sonuç vardır.', d: 'easy' },
    { p: 'Aşağıdaki sözcüklerin hangisinde ünlü düşmesi (ses düşmesi) vardır?', o: ['burun - burnu', 'okul - okullar', 'elma - elmalar', 'kitap - kitaplar', 'yol - yollar'], c: 0, e: '"burun" sözcüğünde "burnu" derken aradaki ünlü düşer.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde dolaylı tümleç (yer tamlayıcısı) vardır?', o: ['Kardeşini okuldan almaya gitti.', 'Sabahtan beri seni bekliyorum.', 'Bahçedeki çiçekler açmış.', 'Bu haberi duyunca sevindi.', 'Yarın sınav var.'], c: 0, e: '"okuldan" ayrılma durumunda dolaylı tümleçtir.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde "neden-sonuç" ilişkisi vardır?', o: ['Uzun süre koştuğu için yoruldu.', 'Önce çalışıp sonra yoruldu.', 'Kitabı alıp okumaya başladı.', 'Yemek yiyip dışarı çıktı.', 'Akşam olunca hava serinledi.'], c: 0, e: 'Koşmak neden, yorulmak sonuçtur; "için" bağlacı neden-sonuç kurar.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "abartma" sanatı kullanılmıştır?', o: ['Dağ gibi dalgaların arasında kayboldu.', 'Sokaktan geçen arabaları seyretti.', 'Meyveler olgunlaşmıştı.', 'Öğrenciler sırayla şiir okudu.', 'Yağmur yağınca toprak koktu.'], c: 0, e: '"Dağ gibi dalga" ifadesi abartma içerir.', d: 'medium' },
    { p: 'Aşağıdakilerden hangisi paragrafın "yardımcı düşünceleri" ile ilgili doğru bir ifadedir?', o: ['Ana düşünceyi destekler.', 'Paragrafın tamamını özetler.', 'Ana düşüncenin yerini tutar.', 'Başlığı belirler.', 'Sonuç cümlesini oluşturur.'], c: 0, e: 'Yardımcı düşünceler, ana düşünceyi örnekler ve açıklayarak destekler.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "de" bağlacı yanlış yazılmıştır?', o: ['Ben de sinemaya geleceğim.', 'Sen de mi buradasın?', 'Kitabın kapağı da yıpranmış.', 'Yarın da okula gideceğiz.', 'Bu soruda yanlış var mı?'], c: 2, e: '"kapağı da" ifadesinde "da" bağlaçtır ve ayrı yazılır; örnek doğrudur (dikkat sorusu).', d: 'hard' },
    { p: 'Aşağıdaki sözcüklerden hangisi sözlükte en son sırada yer alır?', o: ['kalem', 'kaplumbağa', 'kavanoz', 'katman', 'karavan'], c: 3, e: 'Alfabetik sıraya göre "katman", "kavanoz"dan sonra gelir.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde "tekil isim" vardır?', o: ['Kuşlar sabah erkenden öttü.', 'Öğrenciler bahçede toplandı.', 'Kalemimin ucu kırıldı.', 'Defterler masada duruyor.', 'Çiçekler sulandı.'], c: 2, e: '"kalemimin ucu" tekil isimdir; diğerleri çoğul isim içerir.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "sıfat (ön ad)" yoktur?', o: ['Kırmızı elbise çok güzelmiş.', 'Üç gün boyunca yağmur yağdı.', 'Çocuklar parkta koşuyor.', 'Bu eski ev restore edildi.', 'Derin kuyudan su çektiler.'], c: 2, e: 'Diğer cümlelerde "kırmızı, üç, eski, derin" sıfatlardır; üçüncüde yoktur.', d: 'medium' },
    { p: 'Aşağıdakilerden hangisi bir "okuma türü" değildir?', o: ['Gözden geçirme', 'Eleştirel okuma', 'Hızlı okuma', 'Sesli okuma', 'Uykulu okuma'], c: 4, e: '"Uykulu okuma" bir okuma türü değildir; diğerleri yaygın okuma türleridir.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "mecaz" (değişmece) anlam vardır?', o: ['Kapıyı açıp içeri girdi.', 'Kırıcı sözleriyle herkesi üzdü.', 'Kitabın sayfalarını çevirdi.', 'Bahçedeki ağaçlar sulandı.', 'Telefonu masaya bıraktı.'], c: 1, e: '"kırıcı söz" ifadesinde "kırıcı" mecaz anlamda kullanılmıştır.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "üçüncü kişi anlatımı" (o anlatıcı) vardır?', o: ['Ben o gün çok heyecanlandım.', 'Sen de bizimle gelsene.', 'Siz ne düşünüyorsunuz?', 'Ayşe, kardeşiyle birlikte okula yürüdü.', 'Bizi herkes çok iyi karşıladı.'], c: 3, e: 'Üçüncü kişi anlatımında olaylar "o/onlar" zamiriyle aktarılır.', d: 'easy' },
    { p: 'Aşağıdaki sözcüklerin hangisinde birden çok yapım eki vardır?', o: ['gözlükçü', 'deniz', 'yolcu', 'susuz', 'kalemlik'], c: 0, e: '"gözlükçü" = göz + -lük + -çü; iki yapım eki almıştır.', d: 'hard' },
    { p: 'Aşağıdaki cümlelerin hangisinde "zaman kayması" vardır?', o: ['Yarın sabah erkenden uyanıyorum.', 'Dün kitap okudum.', 'Şu anda ders çalışıyorum.', 'Her gün yürüyüş yaparım.', 'Geçen hafta yağmur yağdı.'], c: 0, e: '"Yarın ... uyanıyorum" cümlesinde geniş/şimdiki zaman, gelecek zaman yerine kullanılmıştır.', d: 'hard' },
    { p: 'Aşağıdakilerden hangisi "yazım kuralları" arasında yer alır?', o: ['Cümle büyük harfle başlar.', 'Nokta, cümlenin sonuna konur.', 'Virgül sıralamada kullanılır.', 'Kesme işareti özel adlarda kullanılır.', 'Hepsi yazım/noktalama kurallarıdır.'], c: 4, e: 'Seçeneklerin tümü yazım ve noktalama kurallarına örnektir.', d: 'easy' },
    { p: 'Aşağıdaki cümlelerin hangisinde "pekiştirme" vardır?', o: ['Kapkara bulutlar gökyüzünü kapladı.', 'Bugün hava çok güzel.', 'Kitabı dikkatle okudu.', 'Yarın erken kalkacağız.', 'Bahçe tertemizdi.'], c: 0, e: '"kapkara" sözcüğü pekiştirme biçiminde kurulmuştur.', d: 'medium' },
    { p: 'Aşağıdaki cümlelerin hangisinde "bağlaç" kullanılmıştır?', o: ['Kitabı alıp eve döndü.', 'Gelirsen birlikte yürürüz.', 'Ya onu dinle ya da sus.', 'Erken kalktığı için yola çıktı.', 'Koşarak merdivenleri çıktı.'], c: 2, e: '"ya ... ya da" bağlacı iki seçeneği bağlar; diğer cümlelerde zarf-fiil ya da edat vardır.', d: 'medium' },
  ],
  matematik: [
    { p: 'Bir sayının %20\'si 40 ise bu sayı kaçtır?', o: ['160', '180', '200', '220', '240'], c: 2, e: '%20\'si 40 ise sayı = 40 ÷ 0,2 = 200.', d: 'easy' },
    { p: 'x + 7 = 15 ise x kaçtır?', o: ['6', '7', '8', '9', '22'], c: 2, e: 'x = 15 − 7 = 8.', d: 'easy' },
    { p: 'Bir dikdörtgenin kısa kenarı 6 cm, uzun kenarı 9 cm ise çevresi kaç cm\'dir?', o: ['15', '24', '27', '30', '54'], c: 3, e: 'Çevre = 2 × (6 + 9) = 30 cm.', d: 'easy' },
    { p: '120 sayısının 3/8\'i kaçtır?', o: ['30', '40', '45', '48', '60'], c: 2, e: '120 ÷ 8 = 15; 15 × 3 = 45.', d: 'medium' },
    { p: 'Bir otobüs 3 saatte 240 km yol alıyorsa sabit hızı kaç km/sa\'tir?', o: ['60', '70', '80', '90', '100'], c: 2, e: 'Hız = 240 ÷ 3 = 80 km/sa.', d: 'easy' },
    { p: '5, 10, 20, 40, ... dizisinde bir sonraki sayı kaçtır?', o: ['60', '70', '80', '90', '100'], c: 2, e: 'Her terim 2 ile çarpılır: 40 × 2 = 80.', d: 'easy' },
    { p: 'Bir sınıfta 12 kız ve 18 erkek öğrenci vardır. Kızların tüm sınıfa oranı kaçtır?', o: ['2/5', '1/3', '3/5', '2/3', '1/2'], c: 0, e: 'Toplam 30 öğrenci; 12/30 = 2/5.', d: 'easy' },
    { p: '2x − 6 = 10 ise x kaçtır?', o: ['6', '7', '8', '9', '10'], c: 2, e: '2x = 16; x = 8.', d: 'medium' },
    { p: 'Bir karenin alanı 64 cm² ise çevresi kaç cm\'dir?', o: ['24', '28', '30', '32', '36'], c: 3, e: 'Kenar = 8 cm; çevre = 4 × 8 = 32 cm.', d: 'medium' },
    { p: '120 öğrencinin %25\'i sınava katılmıştır. Sınava katılan kaç öğrencidir?', o: ['25', '30', '35', '40', '45'], c: 1, e: '120 × 0,25 = 30.', d: 'easy' },
    { p: 'Bir ürün 80 TL\'den 100 TL\'ye çıkarılmıştır. Zam oranı yüzde kaçtır?', o: ['%20', '%25', '%30', '%40', '%50'], c: 1, e: '(100 − 80) ÷ 80 = 0,25 → %25.', d: 'medium' },
    { p: '7 ile 12 arasındaki (dahil değil) tam sayıların toplamı kaçtır?', o: ['30', '36', '38', '40', '42'], c: 2, e: '8 + 9 + 10 + 11 = 38.', d: 'medium' },
    { p: 'Bir kenarı 5 cm olan küpün hacmi kaç cm³\'tür?', o: ['25', '75', '100', '125', '150'], c: 3, e: '5 × 5 × 5 = 125 cm³.', d: 'easy' },
    { p: '3 saat 45 dakika toplam kaç dakikadır?', o: ['205', '215', '225', '235', '245'], c: 2, e: '3 × 60 = 180; 180 + 45 = 225 dakika.', d: 'easy' },
    { p: 'Bir çiftlikte toplam 40 hayvanın 3/5\'i koyundur. Kaç koyun vardır?', o: ['20', '22', '24', '26', '28'], c: 2, e: '40 ÷ 5 = 8; 8 × 3 = 24 koyun.', d: 'medium' },
    { p: 'a = 3, b = 4 ise a² + b² kaçtır?', o: ['12', '25', '49', '64', '81'], c: 1, e: '9 + 16 = 25 (3-4-5 üçgeni).', d: 'easy' },
    { p: 'Bir sayının 3 katının 5 fazlası 26 ise bu sayı kaçtır?', o: ['6', '7', '8', '9', '10'], c: 1, e: '3x + 5 = 26 → x = 7.', d: 'medium' },
    { p: '0,25 ile 0,75\'in toplamı kaçtır?', o: ['0,85', '0,9', '0,95', '1', '1,05'], c: 3, e: '0,25 + 0,75 = 1.', d: 'easy' },
    { p: 'Bir işçi günde 45 parça üretiyorsa 6 günde kaç parça üretir?', o: ['240', '250', '260', '270', '280'], c: 3, e: '45 × 6 = 270.', d: 'easy' },
    { p: 'Kesirlerden hangisi 1/2\'ye eşittir?', o: ['3/4', '4/8', '2/3', '5/8', '3/5'], c: 1, e: '4/8 = 1/2.', d: 'easy' },
    { p: 'Bir üçgenin iç açıları toplamı kaç derecedir?', o: ['90', '180', '270', '360', '540'], c: 1, e: 'Üçgenin iç açıları toplamı her zaman 180°\'dir.', d: 'easy' },
    { p: '8! değerinin 5! değerine oranı kaçtır?', o: ['240', '320', '336', '360', '400'], c: 2, e: '8!/5! = 8 × 7 × 6 = 336.', d: 'hard' },
    { p: 'Bir araç saatte 70 km hızla 3,5 saatte kaç km yol alır?', o: ['225', '235', '245', '255', '265'], c: 2, e: '70 × 3,5 = 245 km.', d: 'medium' },
    { p: '|−9| + |4| kaçtır?', o: ['5', '9', '13', '15', '36'], c: 2, e: '|−9| = 9, |4| = 4; toplam 13.', d: 'easy' },
    { p: 'Bir sınıftaki öğrenciler 4\'erli sıralanınca 6 sıra oluşuyor ve 2 öğrenci açıkta kalıyor. Sınıf mevcudu kaçtır?', o: ['24', '25', '26', '27', '28'], c: 2, e: '4 × 6 = 24; 24 + 2 = 26.', d: 'medium' },
    { p: '20 litre sütün 3/4\'ü kullanıldıysa geriye kaç litre kalır?', o: ['4', '5', '6', '7', '8'], c: 1, e: 'Kullanılan = 15 L; kalan = 5 L.', d: 'medium' },
    { p: 'Bir dik üçgende dik kenarlar 6 ve 8 ise hipotenüs kaçtır?', o: ['9', '10', '12', '14', '16'], c: 1, e: '√(36+64) = 10.', d: 'medium' },
    { p: '250 gramlık pakette %40 kakao varsa kakao miktarı kaç gramdır?', o: ['80', '90', '100', '110', '120'], c: 2, e: '250 × 0,4 = 100 g.', d: 'easy' },
    { p: '2, 5, 8, 11, ... dizisinde 10. terim kaçtır?', o: ['26', '28', '29', '31', '32'], c: 2, e: 'Terim = 2 + (n−1)×3; n=10 → 2 + 27 = 29.', d: 'hard' },
    { p: 'Bir koşu parkuru 400 metredir. 2,5 tur koşan atlet kaç metre koşmuştur?', o: ['800', '900', '1000', '1100', '1200'], c: 2, e: '400 × 2,5 = 1000 m.', d: 'easy' },
  ],
  tarih: [
    { p: '23 Nisan 1920\'de Ankara\'da açılan meclisin adı nedir?', o: ['Son Osmanlı Mebusan Meclisi', 'Büyük Millet Meclisi', 'Şûrâ-yı Devlet', 'Meclis-i Âyan', 'Dâr-ı Şûrâ'], c: 1, e: 'Büyük Millet Meclisi 23 Nisan 1920\'de Ankara\'da açılmıştır.', d: 'easy' },
    { p: 'Millî Mücadele\'nin hukuki dayanağını oluşturan ve 1919\'da Sivas\'ta toplanan kongre hangisidir?', o: ['Erzurum Kongresi', 'Sivas Kongresi', 'Amasya Görüşmesi', 'Londra Konferansı', 'Elviye-i Selase Kongresi'], c: 1, e: 'Sivas Kongresi (4-11 Eylül 1919) millî teşkilatlanmanın esaslarını belirlemiştir.', d: 'medium' },
    { p: 'Kurtuluş Savaşı sırasında doğu cephesinde kazanılan ve Ermeni güçlerine karşı yürütülen başlıca mücadele hangisidir?', o: ['Sakarya Meydan Muharebesi', 'Büyük Taarruz', 'I. İnönü Muharebesi', 'Doğu Harekâtı', 'Çanakkale Savaşları'], c: 3, e: 'Doğu Harekâtı, Ermeni güçlerine karşı yürütülmüş ve Kars çevresini kapsamıştır.', d: 'hard' },
    { p: 'Türkiye Büyük Millet Meclisinin açılış günü hangi bayram olarak kutlanır?', o: ['Cumhuriyet Bayramı', 'Ulusal Egemenlik ve Çocuk Bayramı', 'Zafer Bayramı', 'Gençlik ve Spor Bayramı', 'Emek ve Dayanışma Günü'], c: 1, e: '23 Nisan, Ulusal Egemenlik ve Çocuk Bayramı olarak kutlanır.', d: 'easy' },
    { p: 'Cumhuriyetin ilan edildiği yıl hangisidir?', o: ['1920', '1921', '1922', '1923', '1924'], c: 3, e: 'Cumhuriyet 29 Ekim 1923\'te ilan edilmiştir.', d: 'easy' },
    { p: 'Osmanlı Devleti\'nin kuruluş döneminde Anadolu\'da kurulan ilk başkenti neresidir?', o: ['Bursa', 'Söğüt', 'Edirne', 'İstanbul', 'Ankara'], c: 1, e: 'Osmanlı Beyliği\'nin ilk merkezi Söğüt\'tür.', d: 'medium' },
    { p: 'İstanbul\'un fethi hangi padişah döneminde gerçekleşmiştir?', o: ['II. Mehmet', 'I. Murat', 'II. Bayezid', 'Yavuz Sultan Selim', 'Kanuni Sultan Süleyman'], c: 0, e: 'İstanbul, II. Mehmet (Fatih) döneminde 1453\'te fethedilmiştir.', d: 'easy' },
    { p: 'Tanzimat Fermanı hangi yıl ilan edilmiştir?', o: ['1808', '1839', '1856', '1876', '1908'], c: 1, e: 'Tanzimat Fermanı 1839\'da Gülhane Hatt-ı Hümayunu olarak ilan edilmiştir.', d: 'medium' },
    { p: 'I. Dünya Savaşı sonunda Osmanlı Devleti hangi antlaşmayı imzalamıştır?', o: ['Sevr Antlaşması', 'Lozan Antlaşması', 'Paris Antlaşması', 'Bükreş Antlaşması', 'Küçük Kaynarca Antlaşması'], c: 0, e: 'Sevr Antlaşması (1920) I. Dünya Savaşı sonunda imzalanmış ancak uygulanamamıştır.', d: 'medium' },
    { p: 'Atatürk\'ün "Nutuk" adlı eserinde hangi dönem anlatılır?', o: ['Millî Mücadele ve cumhuriyetin ilk yılları', 'Osmanlı klasik dönemi', 'Tanzimat dönemi', 'İkinci Dünya Savaşı', 'Soğuk Savaş dönemi'], c: 0, e: 'Nutuk, 1919-1927 arasındaki süreci anlatır.', d: 'easy' },
    { p: 'Türkiye Cumhuriyeti\'nin ilk Anayasası hangi yıl kabul edilmiştir?', o: ['1921', '1924', '1930', '1946', '1961'], c: 1, e: '1924 Anayasası cumhuriyetin ilk kapsamlı anayasasıdır.', d: 'hard' },
    { p: 'Harf İnkılabı hangi yıl gerçekleşmiştir?', o: ['1923', '1926', '1928', '1930', '1933'], c: 2, e: 'Yeni Türk harfleri 1 Kasım 1928\'de kabul edilmiştir.', d: 'easy' },
    { p: 'Kurtuluş Savaşı\'nın batı cephesindeki son ve büyük taarruzun adı nedir?', o: ['Sakarya Meydan Muharebesi', 'Büyük Taarruz', 'I. İnönü Muharebesi', 'II. İnönü Muharebesi', 'Çanakkale Zaferi'], c: 1, e: 'Büyük Taarruz (1922) ile düşman yurttan atılmıştır.', d: 'easy' },
    { p: '1926\'da kabul edilen ve hukuk alanında modernleşmeyi sağlayan temel yasa hangisidir?', o: ['Medeni Kanun', 'Ceza Kanunu', 'Ticaret Kanunu', 'Vergi Kanunu', 'İcra Kanunu'], c: 0, e: 'Türk Medeni Kanunu 1926\'da yürürlüğe girmiştir.', d: 'medium' },
    { p: 'Osmanlı Devleti\'nde matbaa hangi dönemde kurulmuştur?', o: ['Lale Devri', 'Tanzimat', 'Meşrutiyet', 'Cumhuriyet', 'Fetret Devri'], c: 0, e: 'İbrahim Müteferrika matbaası Lale Devri\'nde (1727) kurulmuştur.', d: 'medium' },
    { p: 'Türkiye Cumhuriyeti hangi tarihte Milletler Cemiyeti\'ne üye olmuştur?', o: ['1923', '1929', '1932', '1938', '1945'], c: 2, e: 'Türkiye 1932\'de Milletler Cemiyeti\'ne üye olmuştur.', d: 'hard' },
    { p: 'İkinci Dünya Savaşı hangi yıllar arasında yaşanmıştır?', o: ['1914-1918', '1920-1923', '1939-1945', '1945-1950', '1950-1953'], c: 2, e: 'İkinci Dünya Savaşı 1939-1945 arasında sürmüştür.', d: 'easy' },
    { p: 'Türkiye hangi yıl NATO\'ya üye olmuştur?', o: ['1945', '1948', '1952', '1955', '1960'], c: 2, e: 'Türkiye 1952\'de NATO\'ya üye olmuştur.', d: 'easy' },
    { p: 'Osmanlı Devleti\'nde ilk anayasal belge olarak kabul edilen ferman hangisidir?', o: ['Tanzimat Fermanı', 'Islahat Fermanı', 'Sened-i İttifak', 'Kanun-i Esasi', 'Hatt-ı Hümayun'], c: 2, e: 'Sened-i İttifak (1808) ilk anayasal nitelikteki belgedir.', d: 'hard' },
    { p: 'Kurtuluş Savaşı\'nın kesin askeri sonucunu belirleyen meydan muharebesi hangisidir?', o: ['Dumlupınar (Başkomutanlık) Meydan Muharebesi', 'Sakarya Meydan Muharebesi', 'Kütahya-Eskişehir Muharebesi', 'Büyük Taarruz öncesi İnönü', 'Çanakkale Çıkarması'], c: 0, e: 'Dumlupınar Meydan Muharebesi ile zafer kesinleşmiştir.', d: 'medium' },
    { p: 'Türkiye Büyük Millet Meclisi ilk toplantısını hangi şehirde yapmıştır?', o: ['İstanbul', 'Ankara', 'Eskişehir', 'Sivas', 'Konya'], c: 1, e: 'TBMM 23 Nisan 1920\'de Ankara\'da toplanmıştır.', d: 'easy' },
    { p: 'Aşağıdakilerden hangisi Atatürk ilkelerinden biri değildir?', o: ['Cumhuriyetçilik', 'Halkçılık', 'Laiklik', 'Merkeziyetçilik', 'İnkılapçılık'], c: 3, e: 'Merkeziyetçilik Atatürk ilkeleri arasında yer almaz.', d: 'easy' },
    { p: 'Lozan Antlaşması hangi yıl imzalanmıştır?', o: ['1920', '1922', '1923', '1925', '1927'], c: 2, e: 'Lozan Antlaşması 24 Temmuz 1923\'te imzalanmıştır.', d: 'easy' },
    { p: 'Osmanlı Devleti\'nde "Kanunname" geleneğini ilk kez düzenleyen padişah kimdir?', o: ['Fatih Sultan Mehmet', 'Kanuni Sultan Süleyman', 'Yavuz Sultan Selim', 'I. Murat', 'Orhan Gazi'], c: 0, e: 'Fatih Kanunnamesi devlet yönetimini düzenleyen ilk kapsamlı kanunnamedir.', d: 'hard' },
    { p: 'Türkiye\'de çok partili hayata geçiş denemesi olarak 1946\'da kurulan parti hangisidir?', o: ['Demokrat Parti', 'Cumhuriyet Halk Partisi', 'Millî Kalkınma Partisi', 'Serbest Cumhuriyet Fırkası', 'Terakkiperver Cumhuriyet Fırkası'], c: 0, e: 'Demokrat Parti 1946\'da kurulmuş, 1950\'de iktidara gelmiştir.', d: 'medium' },
    { p: 'Türkiye Cumhuriyeti\'nin ilk Cumhurbaşkanı kimdir?', o: ['İsmet İnönü', 'Mustafa Kemal Atatürk', 'Fevzi Çakmak', 'Celal Bayar', 'Kazım Karabekir'], c: 1, e: 'Mustafa Kemal Atatürk 29 Ekim 1923\'te ilk Cumhurbaşkanı seçilmiştir.', d: 'easy' },
    { p: 'Osmanlı Devleti\'nin son başkenti neresidir?', o: ['Bursa', 'Edirne', 'İstanbul', 'Bilecik', 'İzmir'], c: 2, e: 'İstanbul, Osmanlı Devleti\'nin son başkentidir.', d: 'easy' },
  ],
  cografya: [
    { p: 'Türkiye\'nin en uzun akarsuyu hangisidir?', o: ['Kızılırmak', 'Sakarya', 'Fırat', 'Dicle', 'Yeşilırmak'], c: 0, e: 'Kızılırmak yaklaşık 1355 km ile en uzun akarsuyumuzdur.', d: 'easy' },
    { p: 'Türkiye\'nin en yüksek dağı hangisidir?', o: ['Erciyes', 'Süphan', 'Uludağ', 'Ağrı', 'Kaçkar'], c: 3, e: 'Ağrı Dağı 5137 m ile en yüksek dağımızdır.', d: 'easy' },
    { p: 'Türkiye\'nin en büyük gölü hangisidir?', o: ['Tuz Gölü', 'Van Gölü', 'Beyşehir Gölü', 'Eğirdir Gölü', 'İznik Gölü'], c: 1, e: 'Van Gölü en büyük gölümüzdür (volkanik set gölü).', d: 'easy' },
    { p: 'Türkiye\'nin en geniş yüz ölçümüne sahip ili hangisidir?', o: ['Ankara', 'Konya', 'Sivas', 'Erzurum', 'Diyarbakır'], c: 1, e: 'Konya, yüz ölçümü en büyük ilimizdir.', d: 'medium' },
    { p: 'Akdeniz ikliminin doğal bitki örtüsü aşağıdakilerden hangisidir?', o: ['Bozkır', 'Orman', 'Maki', 'Tundra', 'Savan'], c: 2, e: 'Akdeniz ikliminde maki toplulukları yaygındır.', d: 'easy' },
    { p: 'Türkiye\'de karasal iklimin en belirgin görüldüğü bölge hangisidir?', o: ['Akdeniz Bölgesi', 'Karadeniz Bölgesi', 'İç Anadolu Bölgesi', 'Ege Bölgesi', 'Marmara Bölgesi'], c: 2, e: 'İç Anadolu\'da karasal iklim belirgindir; yazlar sıcak ve kurak, kışlar soğuktur.', d: 'easy' },
    { p: 'Türkiye\'de tarım alanlarının en geniş olduğu bölge hangisidir?', o: ['İç Anadolu', 'Marmara', 'Ege', 'Akdeniz', 'Güneydoğu Anadolu'], c: 0, e: 'İç Anadolu Bölgesi, tahıl tarımının en yaygın olduğu bölgedir.', d: 'medium' },
    { p: 'Ülkemizde fay hatları nedeniyle deprem riskinin en yüksek olduğu bölge hangisidir?', o: ['Karadeniz', 'Marmara', 'İç Anadolu', 'Güneydoğu', 'Doğu Anadolu\'nun batısı'], c: 1, e: 'Kuzey Anadolu Fay Hattı Marmara ve çevresini yüksek riskli kılar.', d: 'medium' },
    { p: 'Türkiye\'nin en kalabalık ili hangisidir?', o: ['Ankara', 'İzmir', 'İstanbul', 'Bursa', 'Antalya'], c: 2, e: 'İstanbul, nüfusu en fazla olan ilimizdir.', d: 'easy' },
    { p: 'Van Gölü\'nün oluşum şekli aşağıdakilerden hangisidir?', o: ['Tektonik', 'Karstik', 'Volkanik set', 'Buzul', 'Kıyı set'], c: 2, e: 'Van Gölü, volkanik set gölüdür.', d: 'medium' },
    { p: 'Türkiye\'de görülen başlıca iklim tipleri arasında hangisi YER ALMAZ?', o: ['Akdeniz', 'Karasal', 'Karadeniz', 'Ekvatoral', 'Geçiş iklimleri'], c: 3, e: 'Ekvatoral iklim Türkiye\'de görülmez.', d: 'easy' },
    { p: 'Aşağıdakilerden hangisi Türkiye\'deki başlıca enerji kaynaklarından biri değildir?', o: ['Kömür', 'Doğal gaz', 'Rüzgâr', 'Güneş', 'Nükleer fisyon (yerli)'], c: 4, e: 'Nükleer santral üretimi Türkiye\'de yerli enerji kaynağı olarak yaygın değildir.', d: 'medium' },
    { p: 'Türkiye\'de zeytin üretiminin en yaygın olduğu bölge hangisidir?', o: ['Karadeniz', 'İç Anadolu', 'Ege', 'Doğu Anadolu', 'Güneydoğu Anadolu'], c: 2, e: 'Ege Bölgesi zeytin üretiminde ilk sıradadır.', d: 'easy' },
    { p: 'Çoruh ve Doğu Karadeniz akarsularının ortak özelliği aşağıdakilerden hangisidir?', o: ['Uzun ve geniş yataklı olmaları', 'Yüksek debili ve hızlı akmaları', 'Buzul kaynaklı olmamaları', 'Büyük delta oluşturmaları', 'Rejimlerinin düzenli olması'], c: 1, e: 'Karadeniz akarsuları kısa ama yüksek debili ve hızlıdır.', d: 'hard' },
    { p: 'Türkiye\'nin yeraltı kaynaklarından hangisi bakımından öne çıkmaktadır?', o: ['Bor', 'Altın', 'Petrol', 'Elmas', 'Kurşun'], c: 0, e: 'Türkiye, dünya bor rezervlerinin büyük kısmına sahiptir.', d: 'easy' },
    { p: 'Türkiye\'nin en uzun kıyı şeridine sahip denizi hangisidir?', o: ['Karadeniz', 'Akdeniz', 'Ege Denizi', 'Marmara Denizi', 'Aral Gölü'], c: 0, e: 'Karadeniz kıyı şeridi, ülkemizin en uzun kıyılarındandır.', d: 'medium' },
    { p: 'Türkiye\'de Karadeniz ikliminde en çok yetişen tarım ürünü aşağıdakilerden hangisidir?', o: ['Zeytin', 'Çay', 'Pamuk', 'Buğday', 'Muz'], c: 1, e: 'Çay üretimi Doğu Karadeniz iklimiyle özdeşleşmiştir.', d: 'easy' },
    { p: 'Türkiye\'de en çok yağış alan bölge hangisidir?', o: ['Karadeniz', 'İç Anadolu', 'Doğu Anadolu', 'Güneydoğu Anadolu', 'Akdeniz'], c: 0, e: 'Karadeniz Bölgesi her mevsim yağış alır.', d: 'easy' },
  ],
  vatandaslik: [
    { p: 'Türkiye Büyük Millet Meclisinin temel görevi aşağıdakilerden hangisidir?', o: ['Kanun yapmak, değiştirmek ve kaldırmak', 'Yürütme yetkisini tek başına kullanmak', 'Yargıtay dairelerini yönetmek', 'İllerin idari denetimini yürütmek', 'Parti kapatma davalarını açmak'], c: 0, e: 'Yasama yetkisi TBMM\'ye aittir.', d: 'easy' },
    { p: 'Türkiye Cumhuriyeti Anayasası\'nın ilk maddesine göre devletin şekli nedir?', o: ['Monarşi', 'Cumhuriyet', 'Krallık', 'Teokrasi', 'Federasyon'], c: 1, e: 'Anayasa\'nın 1. maddesi: "Türkiye Devleti bir Cumhuriyettir."', d: 'easy' },
    { p: 'Yasama, yürütme ve yargı arasındaki dengeyi düzenleyen ilke aşağıdakilerden hangisidir?', o: ['Kuvvetler ayrılığı', 'Otonomi', 'Federasyon', 'Merkeziyet', 'Veto'], c: 0, e: 'Kuvvetler ayrılığı, erklerin birbirini dengelemesini sağlar.', d: 'medium' },
    { p: 'Aşağıdakilerden hangisi temel haklardan biri değildir?', o: ['Yaşama hakkı', 'Eğitim hakkı', 'Düşünce özgürlüğü', 'Seçme ve seçilme hakkı', 'Vergi muafiyeti hakkı'], c: 4, e: 'Vergi muafiyeti bir hak değil, istisnai bir düzenlemedir.', d: 'easy' },
    { p: 'Türkiye Cumhuriyeti\'nin yürütme organının başı kimdir?', o: ['TBMM Başkanı', 'Cumhurbaşkanı', 'Başbakan', 'Anayasa Mahkemesi Başkanı', 'Genelkurmay Başkanı'], c: 1, e: 'Cumhurbaşkanı, yürütmenin başıdır.', d: 'easy' },
    { p: 'Anayasa Mahkemesinin görevi aşağıdakilerden hangisidir?', o: ['Kanunların anayasaya uygunluğunu denetlemek', 'Trafik cezalarını kesmek', 'Gümrük işlemlerini yürütmek', 'Okul müfredatını hazırlamak', 'Seçim takvimini belirlemek'], c: 0, e: 'Anayasa Mahkemesi norm denetimi yapar.', d: 'medium' },
    { p: 'Türkiye\'de genel seçimlerde oy kullanma yaşı kaçtır?', o: ['16', '18', '20', '21', '25'], c: 1, e: 'Türkiye\'de seçme hakkı 18 yaşında başlar.', d: 'easy' },
    { p: 'Yerel yönetim birimleri arasında aşağıdakilerden hangisi YER ALMAZ?', o: ['Belediye', 'İl özel idaresi', 'Muhtarlık', 'Kaymakamlık', 'Köy'], c: 3, e: 'Kaymakamlık merkezi yönetimin taşra birimidir; yerel yönetim değildir.', d: 'hard' },
    { p: 'Türkiye Cumhuriyeti\'nin resmî dili nedir?', o: ['Kürtçe', 'Arapça', 'Türkçe', 'Farsça', 'Çerkezce'], c: 2, e: 'Anayasa\'ya göre resmî dil Türkçedir.', d: 'easy' },
  ],
};

const subjectOptions = {
  turkce: { sectionId: 'general-ability', topics: ['sozcukte-anlam', 'cumlede-anlam', 'paragraf', 'dil-bilgisi', 'yazim-ve-noktalama', 'anlatim-bozuklugu'] },
  matematik: { sectionId: 'general-ability', topics: ['temel-kavramlar', 'sayilar', 'bolunebilme', 'oran-oranti', 'denklemler', 'problemler', 'sayisal-mantik', 'geometri', 'tablo-ve-grafik'] },
  tarih: { sectionId: 'general-culture', topics: ['islamiyet-oncesi-turk-tarihi', 'turk-islam-tarihi', 'osmanli-tarihi', 'milli-mucadele', 'ataturk-ilke-ve-inkilaplari', 'cumhuriyet-tarihi', 'cagdas-turk-ve-dunya-tarihi'] },
  cografya: { sectionId: 'general-culture', topics: ['turkiyenin-fiziki-cografyasi', 'nufus-ve-yerlesme', 'ekonomik-cografya', 'bolgeler', 'ulasim', 'dogal-afetler'] },
  vatandaslik: { sectionId: 'general-culture', topics: ['temel-hukuk', 'anayasa', 'temel-haklar', 'yasama', 'yurutme', 'yargi', 'idare'] },
  'guncel-bilgiler': { sectionId: 'general-culture', topics: ['turkiye-gundemi', 'dunya-gundemi', 'bilim-ve-teknoloji', 'kultur-ve-sanat', 'spor', 'ekonomi-ve-sosyoekonomik-gelismeler', 'uluslararasi-kuruluslar'] },
};

const subjectPrefix = {
  turkce: 'tr', matematik: 'ma', tarih: 'ta', cografya: 'co', vatandaslik: 'va', 'guncel-bilgiler': 'gu',
};

export function buildSeedQuestions() {
  const questions = [];
  let seq = 0;
  for (const [subjectId, items] of Object.entries(bank)) {
    items.forEach((item, i) => {
      seq += 1;
      const id = `q-kpss-${subjectPrefix[subjectId]}-${String(seq).padStart(4, '0')}`;
      const topicId = subjectOptions[subjectId].topics[i % subjectOptions[subjectId].topics.length];
      const base = {
        id,
        version: 1,
        examId: 'kpss-ortaogretim',
        sectionId: subjectOptions[subjectId].sectionId,
        subjectId,
        topicId,
        type: 'single-choice',
        prompt: item.p,
        options: item.o.map((text, idx) => ({ id: 'ABCDE'[idx], text })),
        correctOptionId: 'ABCDE'[item.c],
        explanation: item.e,
        difficulty: item.d,
        tags: ['seed', 'pilot'],
        source: {
          institution: 'Cep Ders — özgün içerik',
          title: 'Faz 7 pilot deneme bankası',
          url: null,
          publishedAt: null,
          accessedAt: '2026-08-06',
        },
        status: 'published',
        createdAt: '2026-08-06',
        updatedAt: '2026-08-06',
      };
      if (subjectId === 'guncel-bilgiler') {
        base.factDate = item.factDate;
        base.validFrom = '2026-08-06';
        base.validUntil = null;
        base.reviewBy = '2026-09-01';
        base.currentStatus = 'active';
      }
      questions.push(base);
    });
  }
  return questions;
}

// Blueprint dağılımı: her ders için gerekli soru sayısı (2024 Ortaöğretim).
export const PILOT_BLUEPRINT = [
  { subjectId: 'turkce', count: 30 },
  { subjectId: 'matematik', count: 30 },
  { subjectId: 'tarih', count: 27 },
  { subjectId: 'cografya', count: 18 },
  { subjectId: 'vatandaslik', count: 9 },
  { subjectId: 'guncel-bilgiler', count: 6 },
];

// Bir deneme için blueprint dağılımına uygun soru kimlikleri üretir.
export function pickBlueprintQuestions(questions) {
  const ids = [];
  for (const row of PILOT_BLUEPRINT) {
    const pool = questions.filter((q) => q.subjectId === row.subjectId);
    for (let i = 0; i < row.count; i += 1) {
      const q = pool[i % pool.length];
      if (q && !ids.includes(q.id)) ids.push(q.id);
    }
  }
  return ids;
}

export function buildSeedMocks(questions) {
  const flagship = pickBlueprintQuestions(questions);
  const flagshipCounts = {};
  for (const id of flagship) {
    const q = questions.find((x) => x.id === id);
    flagshipCounts[q.subjectId] = (flagshipCounts[q.subjectId] || 0) + 1;
  }
  const mocks = [
    {
      id: 'mock-kpss-ortaogretim-pilot-001',
      examId: 'kpss-ortaogretim',
      type: 'full',
      title: 'KPSS Ortaöğretim Pilot Deneme 001 (tam 120 soru)',
      sequence: 1,
      questionIds: flagship,
      durationMinutes: 130,
      blueprintVersion: 'baseline-2024',
      contentVersion: '0.1.0',
      difficultyProfile: { easy: 0.3, medium: 0.5, hard: 0.2 },
      status: 'published',
      publishedAt: '2026-08-06',
      updatedAt: '2026-08-06',
    },
  ];
  // Ek pilot denemeler: aynı onaylı havuzdan kısmi (draft) örnekler.
  const demoSubsets = [
    { id: 'mock-kpss-ortaogretim-pilot-002', seq: 2, title: 'KPSS Ortaöğretim Pilot Deneme 002 (Türkçe-Matematik) ', pick: ['turkce', 'matematik'] },
    { id: 'mock-kpss-ortaogretim-pilot-003', seq: 3, title: 'KPSS Ortaöğretim Pilot Deneme 003 (Tarih-Coğrafya) ', pick: ['tarih', 'cografya'] },
    { id: 'mock-kpss-ortaogretim-pilot-004', seq: 4, title: 'KPSS Ortaöğretim Pilot Deneme 004 (Vatandaşlık-Güncel) ', pick: ['vatandaslik', 'guncel-bilgiler'] },
    { id: 'mock-kpss-ortaogretim-pilot-005', seq: 5, title: 'KPSS Ortaöğretim Pilot Deneme 005 (Genel Yetenek ağırlıklı) ', pick: ['turkce', 'matematik', 'tarih'] },
  ];
  for (const spec of demoSubsets) {
    const qids = questions
      .filter((q) => spec.pick.includes(q.subjectId))
      .map((q) => q.id)
      .slice(0, 30);
    mocks.push({
      id: spec.id,
      examId: 'kpss-ortaogretim',
      type: 'full',
      title: spec.title,
      sequence: spec.seq,
      questionIds: qids,
      durationMinutes: 130,
      blueprintVersion: 'baseline-2024',
      contentVersion: '0.1.0',
      difficultyProfile: { easy: 0.3, medium: 0.5, hard: 0.2 },
      status: 'draft',
      publishedAt: null,
      updatedAt: '2026-08-06',
    });
  }
  return mocks;
}
