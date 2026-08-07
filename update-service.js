// Faz 4 — güncelleme servisi (sürüm manifesti kontrolü + APK kurulumu).
// İnternet yokken, manifest okunamadığında veya indirme başarısız olduğunda anlaşılır uyarı gösterir.
import { Alert } from 'react-native';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

export const UPDATE_MANIFEST_URL = 'https://raw.githubusercontent.com/ksamed526-lab/cep-ders/main/updates/update.json';

async function downloadAndInstall(url) {
  const target = `${FileSystem.cacheDirectory}cep-ders-update.apk`;
  const result = await FileSystem.downloadAsync(url, target);
  const contentUri = await FileSystem.getContentUriAsync(result.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    type: 'application/vnd.android.package-archive',
    flags: 1 | 268435456,
  });
}

export async function checkForUpdate() {
  try {
    const response = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`);
    if (!response.ok) throw new Error('manifest-http');
    let manifest;
    try {
      manifest = await response.json();
    } catch {
      throw new Error('manifest-invalid');
    }
    if (!manifest.version || !manifest.apkUrl) throw new Error('manifest-invalid');

    const current = Constants.expoConfig?.version || '0.0.0';
    if (manifest.version !== current) {
      Alert.alert('Güncelleme var', `Cep Ders ${manifest.version} sürümü hazır.`, [
        { text: 'Daha sonra' },
        {
          text: 'İndir ve kur',
          onPress: () =>
            downloadAndInstall(manifest.apkUrl).catch(() =>
              Alert.alert('İndirme başarısız', 'APK indirilemedi. Lütfen internet bağlantını kontrol edip tekrar dene.')
            ),
        },
      ]);
    } else {
      Alert.alert('Güncel', 'Cep Ders için yeni sürüm bulunamadı.');
    }
  } catch (error) {
    console.log('[update-debug] caught:', error && error.message, JSON.stringify(error && error.message));
    if (error && (error.message === 'manifest-http' || error.message === 'manifest-invalid')) {
      Alert.alert('Güncelleme kontrol edilemedi', 'Güncelleme sunucusundan bilgi alınamadı. Lütfen daha sonra tekrar dene.');
    } else {
      Alert.alert('Bağlantı yok', 'Güncelleme kontrolü için internet bağlantısı gerekli.');
    }
  }
}
