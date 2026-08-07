# Release İmzalama Kurulumu (Android)

Sürüm: 0.2.0 · Tarih: 2026-08-07 · Durum: **TAMAMLANDI**

## Mevcut durum

Release build'i artık özel **cepders** keystore'u ile imzalanmaktadır
(debug keystore kullanımı kaldırıldı).

## Kurulum yapısı

- Keystore dosyası: `keystore/cep-ders-release.keystore` (repo DIŞINDA, `.gitignore`)
- Yapılandırma: `android/key.properties` (repo DIŞINDA, `.gitignore`)
- Imza alias: `cepderse`
- RSA 2048 · SHA256withRSA · geçerlilik 10000 gün
- SHA256 parmak izi: `2F:5D:A6:86:BD:3B:6B:CC:74:B0:04:ED:3A:7D:06:5B:67:23:C3:A5:CD:B4:8B:D5:93:F1:F5:BF:47:D3:D4:D3`

## Keystore yedeği

Keystore kaybolursa gelecekteki sürümler imzalanamaz ve kullanıcıların cihazlarına
güncelleme kurulamaz. Yedek konumu:

```
C:\Users\Samed\backups\cep-ders-keystore\cep-ders-release.keystore
```

Bu konum masaüstü/proje dışındadır ve mevcut keystore ile birebir aynıdır.
Güvenli yedekleme (ör. şifrelenmiş bulut) önerilir.

## Gelecek sürümler için komutlar

1. Ortam (her komut oturumunda tanımlanır):
   ```
   $env:JAVA_HOME='C:\Users\Samed\AndroidStudio\jdk-17.0.20+8'
   $env:ANDROID_HOME='C:\Users\Samed\AndroidStudio\sdk'
   $env:Path="$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
   ```
2. Release derle:
   ```
   .\gradlew.bat clean assembleRelease --no-daemon
   ```
3. İmza doğrula (alias `cepderse` görünmeli):
   ```
   $env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat verify --print-certs app-release.apk
   ```
4. Yayınla: `gh release create vX.Y.Z releases/cep-ders-vX.Y.Z.apk#cep-ders.apk -t "Android X.Y.Z" -F release-notes.md`

## Notlar

- `key.properties` ve `keystore/` repoya ASLA commit edilmez (`.gitignore` ile korunuyor).
- EAS/Google Play yayını için App Signing farklıdır; bu kurulum GitHub APK dağıtımı içindir.
- Yeni sürümlerde **aynı keystore** kullanılmalıdır; anahtar değişirse güncellemeler kurulamaz.
