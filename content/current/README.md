# Güncel Bilgiler Yönetim Kuralları

Bu klasör, `Güncel Bilgiler` dersinin içeriğini yönetir. Amaç: sınavda sorulabilecek güncel
gelişmelerin doğrulanabilir, tarihli, kaynaklı ve zaman içinde sürdürülebilir şekilde
tutulmasıdır.

## Zorunlu kurallar

1. **Her bilgi tarih ve kaynak içermelidir.** Kaynaksız veya tarihsiz güncel bilgi eklenmez.
2. **Birincil/resmî kaynak tercih edilir.** Kurumların resmî duyuruları, istatistik kurumu ve
   resmî istatistik sayfaları önceliklidir; doğrudan alıntı yapılmaz.
3. **Haber metni kopyalanmaz.** Haber kaynağı yalnızca doğrulama amacıyla kullanılır; soru metni
   ve açıklama özgün cümlelerle yazılır.
4. **Eski bilgiler silinmez, arşivlenir.** Geçerliliği biten bilgi `../archive/` altına taşınır
   ve `currentStatus: "expired"` ile işaretlenir.
5. **Geçerlilik tarihi geçmiş bilgiler aktif testlerde kullanılmaz.** `validUntil` tarihini
   geçen bilgi yeni deneme ve soru seçiminde yer almaz.
6. **Aylık paket yönetimi.** Güncel bilgiler aylık paketler hâlinde toplanır: her ay için bir
   klasör (`2026-08/` gibi) ve ilgili pakette tarih aralığı, kaynaklar ve soru listesi tutulur.
7. **Resmî sınav sorusu izlenimi verilmez.** Güncel bilgi soruları hiçbir zaman "ÖSYM sorusu"
   gibi sunulmaz; kaynak etiketi `Cep Ders — özgün içerik` bilgisini korur.

## Doğrulama

- Doğrulanmamış gerçek güncel bilgi eklenmez. Şema veya akış göstermek gerektiğinde
  `currentStatus: "fixture"` kullanılır; fikstür içerik gerçek bilgi iddiası taşımaz.
- Her değişiklikten sonra kök dizinde `npm run validate:content` çalıştırılır.

## Fixture

- `fixtures/` klasörü şema doğrulaması için örnekler içerir.
- Fikstürler hiçbir zaman paket manifestlerine gerçek içerik olarak yazılmaz.
