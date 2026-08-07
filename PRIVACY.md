# Cep Ders Gizlilik Politikası

Son güncelleme: 2026-08-06 · Sürüm: 0.2.0

## Genel

- Cep Ders **hesap açmadan** tam olarak kullanılabilir: soru çözme, tam deneme, favoriler,
  yanlışlar, ilerleme ve günlük hedef tümü yerel çalışır.
- Uygulama **çevrimdışı** çalışır; soru bankası uygulama paketinde ve içerik paketlerinde gelir.
- **Reklam, analitik ve ölçüm SDK'ları kullanılmaz**; veriler üçüncü taraflarla paylaşılmaz.
- Kamera, konum, mikrofon, rehber ve depolama gibi hassas izinler **istenmez ve kullanılmaz**.

## Hesap ve bulut yedekleme

Hesap açmak **isteğe bağlıdır**. Hesap açılırsa yalnızca şunlar bulut sunucusunda saklanır:

- E-posta adresi (kimlik sağlayıcı doğrulamasıyla)
- Deneme sonuçları (deneme kimliği, puan, süre, doğru/yanlış/boş sayıları)
- Cevap kayıtları (soru kimliği, seçilen seçenek, doğruluk, süre)
- Favoriler, tekrar durumları, günlük ilerleme ve ayarlar (günlük hedef gibi)

Soru metinleri, cevap şıkları ve açıklamalar buluta **gönderilmez ve saklanmaz**.

### Senkronizasyon nasıl çalışır?

- Yerel yaptığın tüm değişiklikler önce cihazındaki **senkronizasyon kuyruğuna** eklenir;
  sunucuya bağlı kalmaz.
- Bağlantı olmadığında kayıtlar cihazda bekler; bağlantı gelince (uygulama açılışında veya
  "Şimdi senkronize et" ile) güvenli HTTPS üzerinden gönderilir.
- Aynı olay iki kez işlenmez (idempotent kimlik). Tamamlanmış deneme sonuçları değiştirilemez
  ve içerik güncellemelerinden bağımsız korunur.
- Senkronizasyon hatası olursa kayıtların **asla** silinmez; kullanıcıya gösterilir ve yeniden denenir.

### Veriler nasıl silinir?

- **Çıkış yapmak**: yerel verilerin cihazında kalır; tekrar girişte senkronize olur.
- **Hesabı silmek**: buluttaki tüm verilerin ve cihazındaki senkronizasyon kayıtları silinir.
  Cihazındaki çalışma verilerin korunur; uygulamayı hesapsız kullanmaya devam edebilirsin.

### Veriler nasıl dışa aktarılır?

Hesap ekranındaki "Verilerimi dışa aktar" ile kendi verini (deneme sonuçları, cevaplar,
favoriler, tekrar durumları, günlük ilerleme, ayarlar) JSON olarak paylaşabilirsin.
Dışa aktarmaya soru metinleri ve içerik paketleri dahil edilmez.

## İçerik paketleri ile kullanıcı verisi ayrılığı

- İçerik paketleri (soru bankası, deneme tanımları, güncel bilgiler) ayrı yönetilir ve
  **asla kullanıcı verisiyle karıştırılmaz**; senkronize edilmez.
- Yalnızca kullanıcının kendi etkinliği (cevaplar, sonuçlar, favoriler, ilerleme) senkronize edilebilir.

## İzinler

- **İnternet**: isteğe bağlı güncelleme kontrolü ve (hesap açılırsa) senkronizasyon için.
- **Uygulama kurma (REQUEST_INSTALL_PACKAGES)**: kullanıcının açıkça "İndir ve kur" düğmesine
  basmasıyla güncelleme APK'sının kurulum ekranını açmak için.

## Şifreler

Şifreler uygulamada saklanmaz; yalnızca güvenilir kimlik sağlayıcısına HTTPS üzerinden gönderilir.
Oturum bilgileri cihazda saklanır (üretimde güvenli cihaz deposu önerilir).

## Güncel bilgiler

- Güncel bilgi içerikleri tarih ve kaynak bilgisiyle sunulur; kaynağı olmayan içerik yayımlanmaz.
- Geçerliliği dolan içerikler aktif testlerde kullanılmaz.

## Değişiklikler

Gizlilik uygulamaları değişirse bu metin, toplanan veriler ve kullanım amaçları açıklanacak
şekilde güncellenir.

## İletişim

Gizlilik ile ilgili sorular için: uygulama mağazası sayfasındaki geliştirici iletişim
bilgileri kullanılabilir.
