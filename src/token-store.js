// Faz 6 — oturum/token saklama.
//
// Güvenlik notu: Oturum tokenları hassas veridir. Üretim dağıtımı için
// `expo install expo-secure-store` ile kurulduktan sonra bu dosyadaki
// AsyncStorage çağrıları SecureStore ile değiştirilmelidir:
//
//   import * as SecureStore from 'expo-secure-store';
//   saveSession  → await SecureStore.setItemAsync('cep2.auth', JSON.stringify(session));
//   loadSession  → const raw = await SecureStore.getItemAsync('cep2.auth'); return raw ? JSON.parse(raw) : null;
//   clearSession → await SecureStore.deleteItemAsync('cep2.auth');
//
// SecureStore projede kurulu olmadığı için (native modül gerekir) burada varsayılan
// AsyncStorage kullanılır ve risk RELEASE-BLOCKERS.md'de belgelenir. Token hiçbir yerde
// loglanmaz ve koda gömülmez.
import * as storage from './storage';

export async function saveSession(session) {
  await storage.saveJson(storage.KEYS.accountSession, session);
}

export async function loadSession() {
  return storage.loadJson(storage.KEYS.accountSession, null);
}

export async function clearSession() {
  await storage.removeKey(storage.KEYS.accountSession);
}
