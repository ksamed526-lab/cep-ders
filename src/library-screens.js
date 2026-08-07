// Faz 5 — paket kataloğu ve soru arama ekranları. Storage yok; props ile beslenir.
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, s, Tag, EmptyState, Header, SectionTitle } from './screens';
import { getTopicById } from './content-data';
import { packageState, packageStateLabel, packageTypeLabel } from './packages';

function formatSize(bytes) {
  if (!bytes) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

// ---------------- PAKET KATALOĞU ----------------

export function PackageCatalogScreen({ manifest, manifestError, installed, appVersion, downloadingId, onInstall, onRefresh, onBack }) {
  const installedMap = useMemo(() => new Map((installed || []).map((p) => [p.packageId, p])), [installed]);

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="İçerik Paketleri" />

        <Pressable accessibilityRole="button" accessibilityLabel="İçerik manifestini yeniden kontrol et" onPress={onRefresh} style={s.btnSoft}>
          <Text style={s.btnSoftText}>Manifesti kontrol et</Text>
        </Pressable>

        {manifestError === 'network' && (
          <View style={{ backgroundColor: C.warnBg, borderRadius: 16, padding: 14, marginTop: 12 }}>
            <Text style={{ fontSize: 12, color: C.warn, fontWeight: '700', lineHeight: 18 }}>
              Manifeste ulaşılamadı (internet yok olabilir). İndirilmiş paketler çevrimdışı çalışmaya devam eder.
            </Text>
          </View>
        )}
        {manifestError === 'invalid' && (
          <View style={{ backgroundColor: C.badBg, borderRadius: 16, padding: 14, marginTop: 12 }}>
            <Text style={{ fontSize: 12, color: C.bad, fontWeight: '700', lineHeight: 18 }}>
              İçerik manifesti geçersiz. Bu sürümde yeni paket listelenemiyor.
            </Text>
          </View>
        )}

        {!manifest && (!installed || installed.length === 0) && (
          <EmptyState title="Paket bulunamadı" body="İçerik manifesti okunamadı ve cihazda indirilmiş paket yok. İnternete bağlanıp manifesti kontrol et." />
        )}

        {(manifest ? manifest.packages : []).map((pkg) => {
          const inst = installedMap.get(pkg.packageId) || null;
          const state = packageState(pkg, inst, appVersion);
          const downloading = downloadingId === pkg.packageId;
          const isInstalled = state === 'installed';
          const isUpdate = state === 'update-available';
          return (
            <View key={pkg.packageId} style={{ backgroundColor: C.card, borderRadius: 20, padding: 18, marginTop: 12 }}>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{pkg.packageId}</Text>
                  <Text style={s.note}>v{pkg.version} · {packageTypeLabel(pkg.packageType)}{pkg.period ? ` · ${pkg.period}` : ''}</Text>
                </View>
                <Tag text={packageStateLabel(state)} tone={state === 'installed' ? 'ok' : state === 'incompatible' || state === 'error' ? 'bad' : state === 'archived' ? 'neutral' : 'warning'} />
              </View>
              <View style={{ flexDirection: 'row', gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>{pkg.questionCount} soru</Text>
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>{pkg.mockCount} deneme</Text>
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>{pkg.currentInfoCount} güncel</Text>
                {formatSize(pkg.sizeBytes) && <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>{formatSize(pkg.sizeBytes)}</Text>}
              </View>

              {downloading && (
                <View accessibilityRole="progressbar" accessibilityLabel={`${pkg.packageId} indiriliyor`} accessibilityLiveRegion="polite" style={{ backgroundColor: C.primarySoft, borderRadius: 12, padding: 12, marginTop: 12 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary }}>İndiriliyor…</Text>
                </View>
              )}

              {state === 'available' || state === 'update-available' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isUpdate ? `${pkg.packageId} güncellemesini indir` : `${pkg.packageId} paketini indir`}
                  disabled={downloading}
                  onPress={() => onInstall(pkg)}
                  style={[s.btn, { marginTop: 12, opacity: downloading ? 0.6 : 1 }]}
                >
                  <Text style={s.btnText}>{isUpdate ? 'Güncelle' : 'İndir'}</Text>
                </Pressable>
              ) : state === 'installed' ? (
                <Text style={{ fontSize: 12, color: C.ok, fontWeight: '800', marginTop: 12 }}>İndirildi · aktif</Text>
              ) : state === 'incompatible' ? (
                <Text style={{ fontSize: 12, color: C.bad, fontWeight: '800', marginTop: 12 }}>Uyumsuz — en az uygulama sürümü: {pkg.minimumAppVersion}</Text>
              ) : state === 'archived' ? (
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: '800', marginTop: 12 }}>Arşivlendi</Text>
              ) : null}
            </View>
          );
        })}

        {installed && installed.length > 0 && (
          <>
            <SectionTitle text="Cihazda indirilmiş" />
            {installed.map((p) => (
              <View key={p.packageId} style={s.card}>
                <View style={s.row}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>{p.packageId}</Text>
                  <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>v{p.version}</Text>
                </View>
                <Text style={s.note}>Yüklendi: {p.installedAt ? p.installedAt.slice(0, 10) : '—'} · çevrimdışı kullanılabilir</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- SORU ARAMA ----------------

export function SearchScreen({ questions, subjects, wrongIds, favoriteIds, dueIds, onSolve, onBack }) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [subjectId, setSubjectId] = useState(null);
  const [topicId, setTopicId] = useState(null);
  const [difficulty, setDifficulty] = useState(null);

  const results = useMemo(() => {
    let list = questions;
    if (subjectId) list = list.filter((q) => q.subjectId === subjectId);
    if (topicId) list = list.filter((q) => q.topicId === topicId);
    if (difficulty) list = list.filter((q) => q.difficulty === difficulty);
    if (scope === 'wrong') {
      const set = new Set(wrongIds);
      list = list.filter((q) => set.has(q.id));
    } else if (scope === 'favorites') {
      const set = new Set(favoriteIds);
      list = list.filter((q) => set.has(q.id));
    } else if (scope === 'due') {
      const set = new Set(dueIds);
      list = list.filter((q) => set.has(q.id));
    } else if (scope === 'current') {
      list = list.filter((q) => q.subjectId === 'guncel-bilgiler');
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (item) =>
          item.prompt.toLowerCase().includes(q) ||
          (item.source && item.source.institution ? item.source.institution.toLowerCase().includes(q) : false)
      );
    }
    return list;
  }, [questions, query, scope, subjectId, topicId, difficulty, wrongIds, favoriteIds, dueIds]);

  const subject = subjects.find((x) => x.id === subjectId) || null;
  const wrongSet = useMemo(() => new Set(wrongIds), [wrongIds]);
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const dueSet = useMemo(() => new Set(dueIds), [dueIds]);

  const scopeChips = [
    { id: 'all', label: 'Tümü' },
    { id: 'wrong', label: 'Yanlışlarım' },
    { id: 'favorites', label: 'Favorilerim' },
    { id: 'due', label: 'Tekrar zamanı' },
    { id: 'current', label: 'Güncel bilgiler' },
  ];

  const difficultyChips = [
    { id: null, label: 'Tüm zorluklar' },
    { id: 'easy', label: 'Kolay' },
    { id: 'medium', label: 'Orta' },
    { id: 'hard', label: 'Zor' },
  ];

  const renderItem = ({ item }) => {
    const topic = getTopicById(item.topicId);
    return (
      <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, marginTop: 10 }}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <Tag text={topic ? topic.subjectName : item.subjectId} tone="neutral" />
          <Tag text={topic ? topic.name : item.topicId} tone="neutral" />
          {wrongSet.has(item.id) && <Tag text="Yanlış" tone="bad" />}
          {favSet.has(item.id) && <Tag text="Favori" tone="warning" />}
          {dueSet.has(item.id) && <Tag text="Tekrar zamanı" tone="warning" />}
        </View>
        <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, fontWeight: '700', marginTop: 10 }} numberOfLines={3}>
          {item.prompt}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Bu soruyu çöz`} onPress={() => onSolve(item.id)} style={[s.btnSoft, { marginTop: 12, paddingVertical: 10 }]}>
          <Text style={s.btnSoftText}>Çöz</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={{ flex: 1 }}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={s.container}>
          <Header onBack={onBack} title="Soru Ara" />
          <TextInput
            accessibilityLabel="Soru metni veya kaynak kurumu ara"
            value={query}
            onChangeText={setQuery}
            placeholder="Soru metni veya kaynak kurumu ara…"
            placeholderTextColor={C.faint}
            style={{ backgroundColor: C.card, borderRadius: 16, borderWidth: 1.5, borderColor: '#E8E2EE', paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: C.ink, marginTop: 10 }}
          />
          <Text style={[s.label, { marginTop: 14 }]}>Filtre</Text>
          <View style={s.chipRow}>
            {scopeChips.map((c) => (
              <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: scope === c.id }} onPress={() => setScope(c.id)} style={[s.chip, scope === c.id && s.chipActive]}>
                <Text style={[s.chipText, scope === c.id && s.chipTextActive]}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {subjects.map((subj) => (
              <Pressable
                key={subj.id}
                accessibilityRole="button"
                accessibilityState={{ selected: subjectId === subj.id }}
                onPress={() => { setSubjectId(subjectId === subj.id ? null : subj.id); setTopicId(null); }}
                style={[s.chip, subjectId === subj.id && s.chipActive]}
              >
                <Text style={[s.chipText, subjectId === subj.id && s.chipTextActive]}>{subj.name}</Text>
              </Pressable>
            ))}
          </View>
          {subject && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {subject.topics.map((t) => (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: topicId === t.id }}
                  onPress={() => setTopicId(topicId === t.id ? null : t.id)}
                  style={[s.chip, topicId === t.id && s.chipActive]}
                >
                  <Text style={[s.chipText, topicId === t.id && s.chipTextActive]}>{t.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {difficultyChips.map((c) => (
              <Pressable key={c.id || 'all'} accessibilityRole="button" accessibilityState={{ selected: difficulty === c.id }} onPress={() => setDifficulty(c.id)} style={[s.chip, difficulty === c.id && s.chipActive]}>
                <Text style={[s.chipText, difficulty === c.id && s.chipTextActive]}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[s.note, { marginTop: 10 }]}>{results.length} sonuç</Text>
        </ScrollView>
        {results.length === 0 ? (
          <View style={{ paddingHorizontal: 20 }}>
            <EmptyState title="Sonuç yok" body="Arama ve filtrelerle eşleşen soru bulunamadı." />
          </View>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>
    </SafeAreaView>
  );
}
