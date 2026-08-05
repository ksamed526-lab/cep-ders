import { Alert, Linking } from 'react-native';
import Constants from 'expo-constants';

export const UPDATE_MANIFEST_URL = 'https://raw.githubusercontent.com/ksamed526-lab/cep-ders/main/updates/update.json';
export async function checkForUpdate() { try { const response = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`); if (!response.ok) throw new Error('Manifest okunamadi'); const manifest = await response.json(); const current = Constants.expoConfig?.version || '0.0.0'; if (manifest.version && manifest.version !== current) Alert.alert('Güncelleme var', `Cep Ders ${manifest.version} sürümü hazır.`, [{ text: 'Daha sonra' }, { text: 'İndir', onPress: () => Linking.openURL(manifest.apkUrl) }]); else Alert.alert('Güncel', 'Cep Ders için yeni sürüm bulunamadı.'); } catch { Alert.alert('Bağlantı yok', 'Güncelleme kontrolü için internet bağlantısı gerekli.'); } }
