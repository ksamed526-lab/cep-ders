// Faz 6 — hesap ekranları. Tüm ekranlar props ile veri alır; AsyncStorage/ağ kullanmaz.
// Giriş yapmamış kullanıcıda bu ekran uygulamanın ana kullanımını engellemez: kullanıcı
// misafir olarak devam edebilir veya hesap oluşturup yerel verilerini aktarabilir.
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from './screens';
import { accountStatusLabel, mapAuthError } from './account-core';

export const ACC = {
  card: '#FFFFFF',
  ink: '#302A36',
  primary: '#5C4F70',
  primarySoft: '#EEEAF7',
  muted: '#756B80',
  faint: '#938A9E',
  border: '#E8E2EE',
  bad: '#C62828',
  badBg: '#FDECEA',
  ok: '#2E7D32',
  okBg: '#E8F5E9',
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 90 },
  label: { fontSize: 12, fontWeight: '800', color: ACC.muted, marginBottom: 8 },
  input: {
    backgroundColor: ACC.card, borderRadius: 14, borderWidth: 1, borderColor: ACC.border,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: ACC.ink, marginTop: 12,
  },
  btn: { backgroundColor: ACC.primary, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 16 },
  btnDisabled: { backgroundColor: '#C9C2D3' },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  btnSoft: { backgroundColor: ACC.primarySoft, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
  btnSoftText: { color: ACC.primary, fontSize: 14, fontWeight: '800' },
  btnDanger: { backgroundColor: ACC.badBg, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
  btnDangerText: { color: ACC.bad, fontSize: 14, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: ACC.card, borderRadius: 20, padding: 18, marginTop: 12 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: ACC.faint, fontWeight: '800' },
  h1: { fontSize: 24, fontWeight: '800', color: ACC.ink, marginTop: 8 },
  h2: { fontSize: 17, fontWeight: '800', color: ACC.ink, marginBottom: 10 },
  note: { fontSize: 11, color: ACC.faint, lineHeight: 16, marginTop: 8 },
  error: { fontSize: 12, color: ACC.bad, lineHeight: 16, marginTop: 10 },
  tabRow: { flexDirection: 'row', backgroundColor: ACC.primarySoft, borderRadius: 14, padding: 4, marginTop: 18 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  tabActive: { backgroundColor: ACC.primary },
  tabText: { fontSize: 12, fontWeight: '800', color: ACC.primary },
  tabTextActive: { color: '#FFFFFF' },
  statusPill: { alignSelf: 'flex-start', fontSize: 10, fontWeight: '800', color: ACC.primary, backgroundColor: ACC.primarySoft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, overflow: 'hidden', marginTop: 6 },
});

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Form({ mode, submitting, error, onSubmit, onSwitchMode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const isSignup = mode === 'signup';

  const handleSubmit = async () => {
    const result = await onSubmit({ email, password });
    if (result && result.errors) setFieldErrors(result.errors);
  };

  return (
    <View>
      <Text style={styles.eyebrow}>BULUT YEDEKLEME</Text>
      <Text style={styles.h1}>Hesap {isSignup ? 'oluştur' : 'giriş'}</Text>
      <Text style={styles.note}>
        Hesap açmak isteğe bağlıdır. Hesapsız da soru çözebilir, ilerlemeni cihazında tutabilirsin.
        Hesap açınca yerel verilerini buluta aktarma seçeneği sunulur; verilerin asla kaybolmaz.
      </Text>

      <View style={styles.tabRow}>
        {[{ id: 'signin', label: 'Giriş' }, { id: 'signup', label: 'Hesap Oluştur' }].map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === t.id }}
            onPress={() => onSwitchMode(t.id)}
            style={[styles.tab, mode === t.id && styles.tabActive]}
          >
            <Text style={[styles.tabText, mode === t.id && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>E-posta</Text>
      <TextInput
        accessibilityLabel="E-posta"
        style={[styles.input, { marginTop: 0 }]}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="ornek@posta.com"
        placeholderTextColor={ACC.faint}
      />
      {fieldErrors.email && <Text style={styles.error}>{fieldErrors.email}</Text>}

      <Text style={styles.label}>Şifre</Text>
      <TextInput
        accessibilityLabel="Şifre"
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        placeholder="En az 6 karakter"
        placeholderTextColor={ACC.faint}
      />
      {fieldErrors.password && <Text style={styles.error}>{fieldErrors.password}</Text>}

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: submitting }}
        disabled={submitting}
        onPress={handleSubmit}
        style={[styles.btn, submitting && styles.btnDisabled]}
      >
        <Text style={styles.btnText}>{submitting ? 'İşleniyor…' : isSignup ? 'Hesap Oluştur' : 'Giriş Yap'}</Text>
      </Pressable>

      <Text style={styles.note}>
        Şifre yalnızca güvenilir kimlik sağlayıcısına gönderilir; uygulamada saklanmaz. Bağlantı HTTPS üzerinden kurulur.
      </Text>
    </View>
  );
}

export function AccountScreen({ account, onSignIn, onSignUp, onSignOut, onDeleteAccount, onSyncNow, onTransfer, onExport, onBack }) {
  const [mode, setMode] = useState('signin');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const signedIn = account && (account.status === 'signed-in' || account.status === 'syncing' || account.status === 'sync-error');
  const syncing = account && account.status === 'syncing';

  const handleSubmit = async ({ email, password }) => {
    setSubmitting(true);
    setError(null);
    try {
      const result = mode === 'signup' ? await onSignUp({ email, password }) : await onSignIn({ email, password });
      if (result && !result.ok) {
        setError(result.message || mapAuthError(result.error));
        return result;
      }
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F6F1' }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container}>
          <Header onBack={onBack} title="Hesap ve Yedekleme" />

          {!signedIn && (
            <>
              <Form
                mode={mode}
                submitting={submitting}
                error={error}
                onSubmit={handleSubmit}
                onSwitchMode={setMode}
              />
              <Pressable
                accessibilityRole="button"
                onPress={onBack}
                style={[styles.btnSoft, { marginTop: 14 }]}
              >
                <Text style={styles.btnSoftText}>Misafir olarak devam et</Text>
              </Pressable>
              <Text style={styles.note}>
                Misafir olarak devam edersen tüm veriler yalnızca bu cihazda kalır.
                Daha sonra istediğin zaman hesap açıp aktarım yapabilirsin.
              </Text>
            </>
          )}

          {signedIn && (
            <>
              <Text style={styles.eyebrow}>HESAP</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: ACC.muted }}>E-posta</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: ACC.ink }}>{account.email || '—'}</Text>
                </View>
                <Text style={styles.statusPill}>{syncing ? 'Senkronize ediliyor' : accountStatusLabel(account.status)}</Text>
              </View>

              <Text style={[styles.eyebrow, { marginTop: 20 }]}>SENKRONİZASYON</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: ACC.muted }}>Son senkronizasyon</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: ACC.ink }}>{formatDate(account.lastSyncAt)}</Text>
                </View>
                <View style={[styles.row, { marginTop: 10 }]}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: ACC.muted }}>Bekleyen değişiklik</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: ACC.ink }}>{account.pending || 0}</Text>
                </View>
                <View style={[styles.row, { marginTop: 10 }]}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: ACC.muted }}>Tekrar denenen</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: ACC.ink }}>{account.retry || 0}</Text>
                </View>
                <View style={[styles.row, { marginTop: 10 }]}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: ACC.muted }}>Başarısız</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: ACC.bad }}>{account.failed || 0}</Text>
                </View>
                {account.syncError && <Text style={styles.error}>{account.syncError}</Text>}
                <Text style={styles.note}>
                  Çevrimdışıyken yapılan tüm değişiklikler burada bekler; bağlantı gelince
                  otomatik ya da "Şimdi senkronize et" ile gönderilir. İçerik paketleri asla
                  kullanıcı verisiyle karıştırılmaz.
                </Text>
              </View>

              <Pressable accessibilityRole="button" onPress={onSyncNow} style={styles.btn}>
                <Text style={styles.btnText}>{syncing ? 'Senkronize ediliyor…' : 'Şimdi senkronize et'}</Text>
              </Pressable>

              <Pressable accessibilityRole="button" onPress={onTransfer} style={styles.btnSoft}>
                <Text style={styles.btnSoftText}>
                  {account.transferred ? 'Yerel veriler hesaba aktarıldı' : 'Yerel verileri hesaba aktar'}
                </Text>
              </Pressable>
              {account.transferred && (
                <Text style={styles.note}>Yerel kayıtların hesaba bağlandı; yeni değişiklikler otomatik senkronize olur.</Text>
              )}

              <Pressable accessibilityRole="button" onPress={onExport} style={styles.btnSoft}>
                <Text style={styles.btnSoftText}>Verilerimi dışa aktar</Text>
              </Pressable>
              <Text style={styles.note}>
                Dışa aktarma yalnızca kendi verini içerir (deneme sonuçları, cevaplar, favoriler,
                tekrar durumları, günlük ilerleme, ayarlar). Soru metinleri dahil edilmez.
              </Text>

              <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.btnSoft}>
                <Text style={styles.btnSoftText}>Çıkış yap</Text>
              </Pressable>
              <Text style={styles.note}>Çıkış yapınca yerel verilerin cihazda kalır; tekrar girişte senkronize olur.</Text>

              <Pressable accessibilityRole="button" onPress={onDeleteAccount} style={styles.btnDanger}>
                <Text style={styles.btnDangerText}>Hesabı sil</Text>
              </Pressable>
              <Text style={styles.note}>
                Hesap silinince buluttaki verilerin temizlenir ve cihazdaki senkronizasyon kayıtları sıfırlanır.
                Cihazındaki çalışma verilerin korunur; uygulamayı hesapsız kullanmaya devam edebilirsin.
              </Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
