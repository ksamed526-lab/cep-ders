# Release İmzalama Kurulumu (Android)

Sürüm: 0.2.0 · Tarih: 2026-08-07 · Durum: **TAMAMLANDI**

## Mevcut durum

v0.2.0 release build'i **Android debug anahtarı** ile imzalanmıştır.
Bu karar bilinçlidir: GitHub'daki mevcut v0.1.2 APK'sı da aynı debug anahtarıyla
imzalı olduğu için yükseltme akışının imza uyumluluğunu korumak için debug
anahtarı kullanılmıştır (farklı anahtar = güncelleme kurulamaz).

- İmza dosyası: `android/app/debug.keystore` (Android SDK tarafından üretilir)
- SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
- CN=Android Debug · RSA 2048

## Yapılandırma

- `android/key.properties` (repo DIŞINDA, `.gitignore`):
  ```
  storeFile=debug.keystore
  storePassword=android
  keyAlias=androiddebugkey
  keyPassword=android
  ```
- `android/app/build.gradle` release bloğu bu dosyayı okur ve `signingConfigs.release` olarak kullanır.
- Keystore gerekirse Android Studio'dan yeniden üretilebilir (debug imzası standarttır).

## Keystore yedeği

Debug anahtarı standart olduğundan kritik değildir, ancak mevcut kopya korunur:

```
C:\Users\Samed\backups\cep-ders-keystore\debug.keystore
```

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
3. İmza doğrula (CN=Android Debug görünmeli):
   ```
   $env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat verify --print-certs app-release.apk
   ```
4. Yayınla: `gh release create vX.Y.Z releases/cep-ders-vX.Y.Z.apk#cep-ders.apk -t "Android X.Y.Z" -F release-notes.md`

## Notlar

- `key.properties` repoya ASLA commit edilmez (`.gitignore` ile korunuyor).
- EAS/Google Play yayını için App Signing farklıdır; bu kurulum GitHub APK dağıtımı içindir.
- Yeni sürümlerde **aynı anahtar** kullanılmalıdır; anahtar değişirse güncellemeler kurulamaz.
- 2026-08-07'de üretilen `keystore/cep-ders-release.keystore` (CN=Mavikare) bu sürümde
  **kullanılmamıştır**; yedeği `C:\Users\Samed\backups\cep-ders-keystore\cep-ders-release.keystore`
  konumunda durmaktadır. Uygulama gerçek bir ürün anahtarına geçirilirse bu keystore kullanılabilir,
  ancak bu, imza değişikliği nedeniyle mevcut kurulumlarda güncelleme akışını kırar (temiz kurulum gerekir).
