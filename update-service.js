import { Alert } from 'react-native';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

export const UPDATE_MANIFEST_URL = 'https://raw.githubusercontent.com/ksamed526-lab/cep-ders/main/updates/update.json';
async function downloadAndInstall(url) { const target = `${FileSystem.cacheDirectory}cep-ders-update.apk`; const result = await FileSystem.downloadAsync(url, target); const contentUri = await FileSystem.getContentUriAsync(result.uri); await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: contentUri, type: 'application/vnd.android.package-archive', flags: 1 | 268435456 }); }
export async function checkForUpdate() { try { const response = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`); if (!response.ok) throw new Error('Manifest okunamadi'); const manifest = await response.json(); const current = Constants.expoConfig?.version || '0.0.0'; if (manifest.version && manifest.version !== current) Alert.alert('Güncelleme var', `Cep Ders ${manifest.version} sürümü hazır.`, [{ text: 'Daha sonra' }, { text: 'İndir ve kur', onPress: () => downloadAndInstall(manifest.apkUrl).catch(() => Alert.alert('İndirme başarısız', 'APK indirilemedi.')) }]); else Alert.alert('Güncel', 'Cep Ders için yeni sürüm bulunamadı.'); } catch { Alert.alert('Bağlantı yok', 'Güncelleme kontrolü için internet bağlantısı gerekli.'); } }
