// Faz 2 — ekranlar. Tüm ekranlar props ile veri alır; hiçbir ekran AsyncStorage kullanmaz.
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CURRICULUM, getSubject, getTopicById, canResume, currentInfoBadge, QUESTION_COUNTS } from './content-data';
import { computeSessionStats, computeGroupedStats, getTodayCount } from './stats';
import { ScratchPadModal } from './components/scratchpad/ScratchPadModal';

export const C = {
  bg: '#F7F6F1',
  card: '#FFFFFF',
  ink: '#302A36',
  primary: '#5C4F70',
  primarySoft: '#EEEAF7',
  accent: '#C77B48',
  muted: '#756B80',
  faint: '#938A9E',
  border: '#E8E2EE',
  okBg: '#E8F5E9',
  ok: '#2E7D32',
  badBg: '#FDECEA',
  bad: '#C62828',
  warnBg: '#FDF3E3',
  warn: '#8A5A00',
};

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { padding: 20, paddingBottom: 90 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: C.faint, fontWeight: '800' },
  h1: { fontSize: 26, fontWeight: '800', color: C.ink, marginTop: 8 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 22, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 18, marginTop: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.primarySoft },
  chipActive: { backgroundColor: C.primary },
  chipText: { fontSize: 12, fontWeight: '800', color: C.muted },
  chipTextActive: { color: '#FFFFFF' },
  btn: { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 15, alignItems: 'center' },
  btnDisabled: { backgroundColor: '#C9C2D3' },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  btnSoft: { backgroundColor: C.primarySoft, borderRadius: 16, paddingVertical: 15, alignItems: 'center' },
  btnSoftText: { color: C.primary, fontSize: 14, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '800', color: C.muted, marginBottom: 8 },
  empty: { backgroundColor: C.card, borderRadius: 20, padding: 22, marginTop: 12, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 8 },
  emptyBody: { fontSize: 12, color: C.muted, marginTop: 6, textAlign: 'center', lineHeight: 18 },
  note: { fontSize: 11, color: C.faint, lineHeight: 16, marginTop: 8 },
});

export function SectionTitle({ text }) {
  return <Text style={s.h2}>{text}</Text>;
}

export function EmptyState({ title, body }) {
  return (
    <View style={s.empty} accessibilityRole="summary">
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyBody}>{body}</Text>
    </View>
  );
}

export function Tag({ text, tone = 'neutral' }) {
  const tones = {
    neutral: { bg: C.primarySoft, color: C.primary },
    ok: { bg: C.okBg, color: C.ok },
    bad: { bg: C.badBg, color: C.bad },
    warning: { bg: C.warnBg, color: C.warn },
  };
  const t = tones[tone] || tones.neutral;
  return <Text style={{ fontSize: 10, fontWeight: '800', color: t.color, backgroundColor: t.bg, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, overflow: 'hidden' }}>{text}</Text>;
}

export function Header({ onBack, title, right }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Geri dön" onPress={onBack} hitSlop={12} style={{ padding: 4 }}>
        <Text style={{ fontSize: 22, color: C.primary, fontWeight: '800' }}>‹</Text>
      </Pressable>
      <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink, flex: 1, textAlign: 'center' }}>{title}</Text>
      <View style={{ minWidth: 32 }}>{right || null}</View>
    </View>
  );
}

// ---------------- ANA EKRAN ----------------

export function HomeScreen({ data, onResume, onStartSubject, onStartMixed, onStartWrong, onStartFavorites, onCheckUpdate, onMocks, onPackages, onSearch }) {
  const attempts = data.attempts || [];
  const settings = data.settings || { dailyGoal: 20 };
  const todayCount = getTodayCount(attempts);
  const goal = settings.dailyGoal || 20;
  const active = data.activeSession && canResume(data.activeSession) ? data.activeSession : null;
  const progressPct = Math.min(100, Math.round((todayCount / goal) * 100));

  const counts = useMemo(() => {
    const by = {};
    let total = 0;
    for (const q of data.pool || []) {
      by[q.subjectId] = (by[q.subjectId] || 0) + 1;
      total += 1;
    }
    return { total, by };
  }, [data.pool]);

  const renderSubject = (subject) => {
    const qc = counts.by[subject.id] || 0;
    return (
      <Pressable
        key={subject.id}
        accessibilityRole="button"
        accessibilityLabel={`${subject.name} ders testi başlat, ${qc} soru mevcut`}
        onPress={() => onStartSubject(subject.id)}
        style={{ backgroundColor: C.card, borderRadius: 20, padding: 16, marginTop: 10 }}
      >
        <View style={s.row}>
          <View style={{ backgroundColor: C.primarySoft, borderRadius: 12, width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: C.primary }}>{subject.name.slice(0, 1)}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{subject.name}</Text>
            <Text style={s.note}>{subject.topics.length} konu · {qc} soru</Text>
          </View>
          <Text style={{ fontSize: 18, color: C.primary, fontWeight: '800' }}>›</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.row}>
          <View>
            <Text style={s.eyebrow}>CEP DERS</Text>
            <Text style={s.h1}>Bugün 10 dakika yeter.</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Güncellemeleri kontrol et" onPress={onCheckUpdate} style={{ backgroundColor: C.primarySoft, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: C.primary }}>Güncelle</Text>
          </Pressable>
        </View>

        <View style={{ backgroundColor: C.primary, borderRadius: 24, padding: 21, marginTop: 22 }}>
          <Text style={{ fontSize: 10, letterSpacing: 1.5, color: '#D4CBE3', fontWeight: '800' }}>ÇALIŞMA ALANI</Text>
          <Text style={{ fontSize: 22, color: '#FFFDF8', fontWeight: '800', marginTop: 8 }}>KPSS Ortaöğretim · Soru Çözümü</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
            <Text style={{ fontSize: 13, color: '#D4CBE3', fontWeight: '700' }}>Günlük hedef</Text>
            <Text style={{ fontSize: 13, color: '#FFFFFF', fontWeight: '800' }}>{todayCount} / {goal} soru</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 8, overflow: 'hidden' }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.accent, width: `${progressPct}%` }} />
          </View>
        </View>

        {active && (
          <Pressable accessibilityRole="button" accessibilityLabel="Devam eden testi sürdür" onPress={onResume} style={{ backgroundColor: '#F8E5D4', borderRadius: 20, padding: 18, marginTop: 14 }}>
            <View style={s.row}>
              <View>
                <Text style={{ fontSize: 11, color: C.warn, fontWeight: '800' }}>DEVAM EDEN TEST</Text>
                <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink, marginTop: 4 }}>{active.questionIds.length} soruluk test</Text>
              </View>
              <View style={{ backgroundColor: C.primary, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16 }}>
                <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>Devam et ›</Text>
              </View>
            </View>
          </Pressable>
        )}

        <Text style={{ fontSize: 12, fontWeight: '800', color: C.muted, marginTop: 22 }}>TEST SEÇ</Text>
        <View style={s.chipRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Karışık test başlat" onPress={onStartMixed} style={s.chip}><Text style={s.chipText}>Karışık test</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Yanlışlarımdan test başlat" onPress={onStartWrong} style={s.chip}><Text style={s.chipText}>Yanlışlarım</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Favorilerimden test başlat" onPress={onStartFavorites} style={s.chip}><Text style={s.chipText}>Favorilerim</Text></Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tam denemeleri aç"
          onPress={onMocks}
          style={{ backgroundColor: C.card, borderRadius: 20, padding: 18, marginTop: 14, borderWidth: 2, borderColor: C.primarySoft }}
        >
          <View style={s.row}>
            <View>
              <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>Tam Denemeler</Text>
              <Text style={s.note}>Süreli KPSS denemeleri · otomatik teslim</Text>
            </View>
            <View style={{ backgroundColor: C.primary, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16 }}>
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>Aç ›</Text>
            </View>
          </View>
        </Pressable>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="İçerik paketlerini aç" onPress={onPackages} style={{ flex: 1, backgroundColor: C.card, borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: '#E8E2EE' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>İçerik Paketleri</Text>
            <Text style={s.note}>İndir · güncelle</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Soru ara" onPress={onSearch} style={{ flex: 1, backgroundColor: C.card, borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: '#E8E2EE' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>Soru Ara</Text>
            <Text style={s.note}>Filtrele · tekrarla</Text>
          </Pressable>
        </View>

        <SectionTitle text="Genel Yetenek" />
        {CURRICULUM.subjects.filter((x) => x.sectionId === 'general-ability').map(renderSubject)}

        <SectionTitle text="Genel Kültür" />
        {CURRICULUM.subjects
          .filter((x) => x.sectionId === 'general-culture' && x.id !== 'guncel-bilgiler')
          .map(renderSubject)}

        <SectionTitle text="Güncel Bilgiler" />
        {CURRICULUM.subjects.filter((x) => x.id === 'guncel-bilgiler').map(renderSubject)}
        <Text style={s.note}>Güncel bilgiler soruları tarih ve kaynak etiketiyle çözülür; fikstür içerik gerçek bilgi iddiası taşımaz.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- TEST SEÇİM ----------------

export function TestSetupScreen({ preset, subjectId, topics, availableCounts, onStart, onBack }) {
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState(preset && preset.mode === 'topic' ? 'topic' : 'subject');
  const [topicId, setTopicId] = useState(null);
  const subject = getSubject(subjectId) || null;
  const title = preset ? preset.title : subject ? subject.name : 'Test';

  const currentCount = () => {
    if (mode === 'topic') return topicId ? availableCounts.byTopic[topicId] || 0 : 0;
    return availableCounts.current;
  };

  const canStart = mode !== 'topic' ? currentCount() > 0 : !!topicId && currentCount() > 0;
  const showShortage = canStart && currentCount() < count;
  const showEmptyState = mode !== 'topic' ? currentCount() === 0 : !!topicId && currentCount() === 0;

  const start = (exactCount) => {
    onStart({
      mode: mode === 'topic' ? 'topic' : preset && preset.mode ? preset.mode : 'subject',
      count: exactCount || count,
      subjectId,
      topicId: mode === 'topic' ? topicId : undefined,
    });
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title={title} />
        <Text style={s.eyebrow}>TEST OLUŞTUR</Text>

        {!preset && (
          <>
            <Text style={s.label}>Test türü</Text>
            <View style={s.chipRow}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'subject' }} onPress={() => { setMode('subject'); setTopicId(null); }} style={[s.chip, mode === 'subject' && s.chipActive]}>
                <Text style={[s.chipText, mode === 'subject' && s.chipTextActive]}>Ders testi</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'topic' }} onPress={() => setMode('topic')} style={[s.chip, mode === 'topic' && s.chipActive]}>
                <Text style={[s.chipText, mode === 'topic' && s.chipTextActive]}>Konu testi</Text>
              </Pressable>
            </View>
          </>
        )}

        {mode === 'topic' && (
          <>
            <Text style={[s.label, { marginTop: 18 }]}>Konu seç</Text>
            <View style={s.chipRow}>
              {topics.map((t) => {
                const qc = availableCounts.byTopic[t.id] || 0;
                return (
                  <Pressable
                    key={t.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: topicId === t.id }}
                    accessibilityLabel={`${t.name} konusu, ${qc} soru`}
                    onPress={() => setTopicId(t.id)}
                    style={[s.chip, topicId === t.id && s.chipActive]}
                  >
                    <Text style={[s.chipText, topicId === t.id && s.chipTextActive]}>{t.name} ({qc})</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <Text style={[s.label, { marginTop: 18 }]}>Soru sayısı</Text>
        <View style={s.chipRow}>
          {QUESTION_COUNTS.map((c) => (
            <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: count === c }} onPress={() => setCount(c)} style={[s.chip, count === c && s.chipActive]}>
              <Text style={[s.chipText, count === c && s.chipTextActive]}>{c} soru</Text>
            </Pressable>
          ))}
        </View>

        {showEmptyState && (
          <EmptyState title="Yeterli soru yok" body={preset ? preset.emptyBody : 'Bu kategoride henüz soru yok. İçerik eklenince test oluşturabilirsin.'} />
        )}
        {canStart && showShortage && (
          <View style={{ backgroundColor: C.warnBg, borderRadius: 16, padding: 14, marginTop: 16 }}>
            <Text style={{ fontSize: 12, color: C.warn, fontWeight: '700', lineHeight: 18 }}>
              Bu kategoride {count} soruluk test için yeterli içerik yok (mevcut: {currentCount()} soru).
            </Text>
          </View>
        )}

        {canStart && (
          <View style={{ gap: 10, marginTop: 18 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${count} soruluk testi başlat`} onPress={() => start(null)} style={[s.btn, showShortage && s.btnDisabled]} disabled={showShortage}>
              <Text style={s.btnText}>{showShortage ? 'Yeterli soru yok' : 'Testi başlat'}</Text>
            </Pressable>
            {showShortage && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Mevcut ${currentCount()} soruyla testi başlat`} onPress={() => start(currentCount())} style={s.btnSoft}>
                <Text style={s.btnSoftText}>Mevcut {currentCount()} soruyla başla</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- SORU EKRANI ----------------

export function QuizScreen({ session, question, subjectName, topicName, totalCount, isFavorite, onToggleFavorite, onNext, onQuit, scratchpadEnabled }) {
  const [selected, setSelected] = useState(null);
  const [checked, setChecked] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const shownAt = useMemo(() => Date.now(), []);
  const position = session.currentIndex + 1;
  const badge = currentInfoBadge(question);
  const result = checked ? { isCorrect: selected === question.correctOptionId, correctOptionId: question.correctOptionId } : null;

  const answerDuration = () => Date.now() - shownAt;

  const optionState = (optId) => {
    if (!checked) return selected === optId ? 'selected' : 'idle';
    if (optId === question.correctOptionId) return 'correct';
    if (optId === selected) return 'wrong';
    return 'dim';
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 90 }}>
        <View style={s.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Testten çık; ilerleme kaydedilir" onPress={onQuit} hitSlop={12} style={{ padding: 4 }}>
            <Text style={{ fontSize: 22, color: C.primary, fontWeight: '800' }}>‹</Text>
          </Pressable>
          <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink, flex: 1, textAlign: 'center' }}>{position} / {totalCount}</Text>
          {scratchpadEnabled && (
            <Pressable accessibilityRole="button" accessibilityLabel="Karalama defterini aç" onPress={() => setScratchOpen(true)} hitSlop={12} style={{ padding: 6, marginRight: 6 }}>
              <Text style={{ fontSize: 20, color: C.primary, fontWeight: '800' }}>✎</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'} onPress={onToggleFavorite} hitSlop={12} style={{ padding: 4 }}>
            <Text style={{ fontSize: 24, color: isFavorite ? C.accent : '#C5B6D7' }}>{isFavorite ? '★' : '☆'}</Text>
          </Pressable>
        </View>

        <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E4DDEB', marginTop: 10, overflow: 'hidden' }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.primary, width: `${Math.round((position / totalCount) * 100)}%` }} />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          <Tag text={subjectName} tone="neutral" />
          <Tag text={topicName} tone="neutral" />
          {badge && <Tag text={badge.label} tone={badge.tone} />}
        </View>

        <Text style={{ fontSize: 20, lineHeight: 30, color: C.ink, fontWeight: '800', marginTop: 20 }}>{question.prompt}</Text>

        <View style={{ marginTop: 18 }}>
          {question.options.map((opt) => {
            const state = optionState(opt.id);
            const bg = state === 'selected' ? '#EFE9F7' : state === 'correct' ? C.okBg : state === 'wrong' ? C.badBg : C.card;
            const border = state === 'selected' ? C.primary : state === 'correct' ? C.ok : state === 'wrong' ? C.bad : '#E8E2EE';
            const letter = state === 'correct' ? '✓' : state === 'wrong' ? '✗' : opt.id;
            const letterColor = state === 'correct' ? C.ok : state === 'wrong' ? C.bad : C.primary;
            return (
              <Pressable
                key={opt.id}
                accessibilityRole="button"
                accessibilityState={{ selected: state === 'selected', disabled: checked }}
                accessibilityLabel={`${opt.id} seçeneği: ${opt.text}`}
                disabled={checked}
                onPress={() => setSelected(opt.id)}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: bg, borderRadius: 16, borderWidth: 2, borderColor: border, padding: 14, marginTop: 10 }}
              >
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: state === 'dim' ? '#E4DDEB' : '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D8CFE3' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: letterColor }}>{letter}</Text>
                </View>
                <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, flex: 1, marginLeft: 12, opacity: state === 'dim' ? 0.6 : 1 }}>{opt.text}</Text>
              </Pressable>
            );
          })}
        </View>

        {checked && (
          <View style={{ backgroundColor: result.isCorrect ? C.okBg : C.badBg, borderRadius: 16, padding: 16, marginTop: 18 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: result.isCorrect ? C.ok : C.bad }}>
              {result.isCorrect ? 'Doğru' : `Yanlış — doğru cevap: ${result.correctOptionId}`}
            </Text>
            <Text style={{ fontSize: 13, lineHeight: 20, color: C.ink, marginTop: 6 }}>{question.explanation}</Text>
            {question.source && (
              <Text style={{ fontSize: 11, color: C.muted, marginTop: 10, lineHeight: 16 }}>
                Kaynak: {question.source.institution}{question.source.title ? ` · ${question.source.title}` : ''}
              </Text>
            )}
            {question.subjectId === 'guncel-bilgiler' && (
              <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.08)', marginTop: 10, paddingTop: 10, gap: 2 }}>
                {question.factDate && <Text style={{ fontSize: 11, color: C.muted }}>Bilgi tarihi: {question.factDate}</Text>}
                {question.validUntil && <Text style={{ fontSize: 11, color: C.muted }}>Geçerlilik sonu: {question.validUntil}</Text>}
                {question.source && question.source.url ? (
                  <Pressable accessibilityRole="link" onPress={() => Linking.openURL(question.source.url)} hitSlop={8}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: C.primary, textDecorationLine: 'underline' }}>Kaynak bağlantısı ›</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </View>
        )}

        <View style={{ marginTop: 22 }}>
          {!checked ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cevabı kontrol et"
              accessibilityState={{ disabled: !selected }}
              disabled={!selected}
              onPress={() => setChecked(true)}
              style={[s.btn, !selected && s.btnDisabled]}
            >
              <Text style={s.btnText}>Cevabı kontrol et</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={position >= totalCount ? 'Testi tamamla' : 'Sonraki soru'} onPress={() => onNext({ selectedOptionId: selected, durationMs: answerDuration() })} style={s.btn}>
              <Text style={s.btnText}>{position >= totalCount ? 'Testi tamamla' : 'Sonraki soru'}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      {scratchpadEnabled && (
        <ScratchPadModal visible={scratchOpen} questionId={question.id} onClose={() => setScratchOpen(false)} />
      )}
    </SafeAreaView>
  );
}

// ---------------- SONUÇ ----------------

export function ResultScreen({ session, attempts, questionMap, onReview, onRetry, onHome }) {
  const stats = computeSessionStats(attempts, session.questionIds.length);
  const bySubject = computeGroupedStats(attempts, questionMap, 'subjectId');
  const byTopic = computeGroupedStats(attempts, questionMap, 'topicId');
  const wrongCount = bySubject.reduce((acc, g) => acc + g.wrong, 0);

  const statBox = (label, value, color, bg) => (
    <View style={{ flex: 1, backgroundColor: bg, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color }}>{value}</Text>
      <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>{label}</Text>
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Text style={[s.eyebrow, { marginTop: 14 }]}>TEST TAMAMLANDI</Text>
        <Text style={s.h1}>Sonuç</Text>

        <View style={{ backgroundColor: C.primary, borderRadius: 24, padding: 21, marginTop: 16 }}>
          <Text style={{ fontSize: 12, color: '#D4CBE3', fontWeight: '700' }}>Başarı</Text>
          <Text style={{ fontSize: 44, color: '#FFFDF8', fontWeight: '800', marginTop: 4 }}>%{stats.percent}</Text>
          <Text style={{ fontSize: 12, color: '#D4CBE3', marginTop: 6 }}>{stats.correct} doğru · {stats.wrong} yanlış · {stats.blank} boş</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {statBox('Toplam', stats.total, C.ink, C.card)}
          {statBox('Doğru', stats.correct, C.ok, C.okBg)}
          {statBox('Yanlış', stats.wrong, C.bad, C.badBg)}
          {statBox('Boş', stats.blank, C.muted, '#ECEAF1')}
        </View>

        <SectionTitle text="Ders bazlı sonuç" />
        {bySubject.length === 0 && <EmptyState title="Sonuç yok" body="Cevaplanmış soru bulunamadı." />}
        {bySubject.map((g) => {
          const subj = getSubject(g.id);
          return (
            <View key={g.id} style={s.card}>
              <View style={s.row}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{subj ? subj.name : g.id}</Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
              </View>
              <Text style={s.note}>{g.correct} doğru · {g.wrong} yanlış</Text>
            </View>
          );
        })}

        <SectionTitle text="Konu bazlı sonuç" />
        {byTopic.map((g) => {
          const topic = getTopicById(g.id);
          return (
            <View key={g.id} style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginTop: 8 }}>
              <View style={s.row}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink, flex: 1 }}>{topic ? topic.name : g.id}</Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
              </View>
              <Text style={s.note}>{topic ? topic.subjectName : ''} · {g.correct} doğru · {g.wrong} yanlış</Text>
            </View>
          );
        })}

        <View style={{ gap: 10, marginTop: 22 }}>
          {wrongCount > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Yanlış soruları incele" onPress={onReview} style={s.btnSoft}>
              <Text style={s.btnSoftText}>Yanlış soruları incele ({wrongCount})</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Aynı testi tekrar çöz" onPress={onRetry} style={s.btn}>
            <Text style={s.btnText}>Aynı testi tekrar çöz</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Ana sayfaya dön" onPress={onHome} style={s.btnSoft}>
            <Text style={s.btnSoftText}>Ana sayfaya dön</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- YANLIŞLARI İNCELE (SONUÇ SONRASI) ----------------

export function ReviewScreen({ session, attempts, questionMap, onBack }) {
  const wrongAttempts = attempts.filter((a) => a.selectedOptionId && !a.wasSkipped && !a.isCorrect);
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Yanlışları İncele" />
        {wrongAttempts.length === 0 && <EmptyState title="Yanlış yok" body="Bu testte yanlış cevaplanan soru bulunmuyor." />}
        {wrongAttempts.map((a) => {
          const q = questionMap.get(a.questionId);
          if (!q) return null;
          return (
            <View key={a.attemptId} style={s.card}>
              <Text style={{ fontSize: 13, lineHeight: 20, color: C.ink, fontWeight: '800' }}>{q.prompt}</Text>
              <Text style={{ fontSize: 12, color: C.bad, marginTop: 8 }}>Senin cevabın: {a.selectedOptionId}</Text>
              <Text style={{ fontSize: 12, color: C.ok, marginTop: 4 }}>Doğru cevap: {q.correctOptionId}</Text>
              <Text style={{ fontSize: 13, lineHeight: 20, color: C.muted, marginTop: 10 }}>{q.explanation}</Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- YANLIŞLARIM ----------------

export function WrongScreen({ items, onSolveOne, onSolveAll, onBack }) {
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Yanlışlarım" />
        {items.length === 0 && <EmptyState title="Henüz yanlış sorun yok" body="Yanlış cevapladığın sorular burada birikir. Test çözerek başla." />}
        {items.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={`${Math.min(10, items.length)} soruluk yanlışlar testi başlat`} onPress={() => onSolveAll(Math.min(10, items.length))} style={s.btn}>
            <Text style={s.btnText}>Yanlışları tekrar çöz ({Math.min(10, items.length)})</Text>
          </Pressable>
        )}
        {items.map(({ question, attempt }) => (
          <View key={question.id} style={s.card}>
            <View style={s.row}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: C.primary, backgroundColor: C.primarySoft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, overflow: 'hidden' }}>
                {question.subjectId === 'guncel-bilgiler' ? 'Güncel Bilgiler' : (getSubject(question.subjectId) || {}).name}
              </Text>
              <Tag text="Yanlış" tone="bad" />
            </View>
            <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, fontWeight: '700', marginTop: 12 }} numberOfLines={3}>{question.prompt}</Text>
            {attempt && <Text style={s.note}>Son cevap: {attempt.selectedOptionId} · Doğru: {question.correctOptionId}</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel={`Bu soruyu tekrar çöz: ${question.prompt}`} onPress={() => onSolveOne(question.id)} style={[s.btnSoft, { marginTop: 12 }]}>
              <Text style={s.btnSoftText}>Tekrar çöz</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- FAVORİLERİM ----------------

export function FavoritesScreen({ items, onRemove, onStart, onBack }) {
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Favorilerim" />
        {items.length === 0 && <EmptyState title="Henüz favori sorun yok" body="Soru ekranındaki yıldızla soruları favorilere ekleyebilirsin." />}
        {items.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={`${Math.min(10, items.length)} soruluk favori testi başlat`} onPress={() => onStart(Math.min(10, items.length))} style={s.btn}>
            <Text style={s.btnText}>Favorilerden test başlat ({Math.min(10, items.length)})</Text>
          </Pressable>
        )}
        {items.map((q) => (
          <View key={q.id} style={s.card}>
            <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, fontWeight: '700' }} numberOfLines={3}>{q.prompt}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Soruyu favorilerden çıkar" onPress={() => onRemove(q.id)} hitSlop={10} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
              <Text style={{ fontSize: 24, color: C.accent }}>★</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- İLERLEME ----------------

export function ProgressScreen({ stats, todayCount, dailyGoal, mockProgress, mockSubjectStats, streak, lastStudyDay, last7, todayMinutes, dailyGoalMinutes, onMocks, onBack }) {
  const pct = Math.min(100, Math.round((todayCount / (dailyGoal || 20)) * 100));
  const minutePct = dailyGoalMinutes ? Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100)) : 0;
  const max7 = Math.max(1, ...last7.map((d) => d.count));
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="İlerleme" />

        <View style={{ backgroundColor: C.primary, borderRadius: 24, padding: 21, marginTop: 10 }}>
          <Text style={{ fontSize: 12, color: '#D4CBE3', fontWeight: '700' }}>Günlük hedef</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            <Text style={{ fontSize: 20, color: '#FFFDF8', fontWeight: '800' }}>{todayCount} / {dailyGoal || 20}</Text>
            <Text style={{ fontSize: 13, color: '#D4CBE3', fontWeight: '700' }}>%{pct}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 8, overflow: 'hidden' }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.accent, width: `${pct}%` }} />
          </View>
          {dailyGoalMinutes > 0 && (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                <Text style={{ fontSize: 12, color: '#D4CBE3', fontWeight: '700' }}>Dakika hedefi</Text>
                <Text style={{ fontSize: 13, color: '#FFFDF8', fontWeight: '800' }}>{todayMinutes} / {dailyGoalMinutes} dk</Text>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 8, overflow: 'hidden' }}>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: C.accent, width: `${minutePct}%` }} />
              </View>
            </>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{streak}</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>Günlük seri</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }} numberOfLines={1}>{lastStudyDay || '—'}</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>Son çalışma</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{todayMinutes}</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>Bugün (dk)</Text>
          </View>
        </View>

        {last7.length > 0 && (
          <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 18, marginTop: 14 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: C.muted }}>Son 7 gün</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 70, marginTop: 10 }}>
              {last7.map((d) => (
                <View key={d.day} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={{ width: '100%', borderRadius: 6, backgroundColor: d.count > 0 ? C.primary : '#E4DDEB', height: Math.max(6, (d.count / max7) * 54) }} />
                  <Text style={{ fontSize: 9, fontWeight: '700', color: C.muted, marginTop: 4 }}>{d.day.slice(5)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{stats.totalSolved}</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>Toplam soru</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.okBg, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ok }}>{stats.correct}</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>Doğru</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.badBg, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.bad }}>{stats.wrong}</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>Yanlış</Text>
          </View>
        </View>

        <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 18, marginTop: 14 }}>
          <View style={s.row}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>Genel başarı</Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: C.primary }}>%{stats.percent}</Text>
          </View>
          <View style={[s.row, { marginTop: 10 }]}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>Favori soru</Text>
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{stats.favoritesCount}</Text>
          </View>
        </View>

        <SectionTitle text="Tam Denemeler" />
        {mockProgress && mockProgress.completedCount === 0 ? (
          <EmptyState title="Henüz deneme çözülmedi" body="Denemeler sekmesinden süreli tam deneme başlatabilirsin." />
        ) : (
          <View style={s.card}>
            <View style={s.row}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>Çözülen deneme</Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{mockProgress ? mockProgress.completedCount : 0}</Text>
            </View>
            <View style={[s.row, { marginTop: 10 }]}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>Ortalama başarı</Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.primary }}>%{mockProgress ? mockProgress.averagePercentage : 0}</Text>
            </View>
            <View style={[s.row, { marginTop: 10 }]}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>En iyi net</Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{mockProgress && mockProgress.bestNet != null ? mockProgress.bestNet : '—'}</Text>
            </View>
            <View style={[s.row, { marginTop: 10 }]}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>Son deneme</Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>
                {mockProgress && mockProgress.last ? `${mockProgress.last.correctCount}D ${mockProgress.last.wrongCount}Y · net ${mockProgress.last.net}` : '—'}
              </Text>
            </View>
            {mockProgress && mockProgress.trend.length > 1 && (
              <View style={{ marginTop: 12 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginBottom: 6 }}>Son denemelerdeki gelişim</Text>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 64 }}>
                  {mockProgress.trend.map((p, i) => (
                    <View key={`${p}-${i}`} style={{ flex: 1, alignItems: 'center' }}>
                      <View style={{ width: '100%', borderRadius: 6, backgroundColor: C.primary, height: Math.max(6, (p / 100) * 52) }} />
                      <Text style={{ fontSize: 9, fontWeight: '700', color: C.muted, marginTop: 4 }}>%{p}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            {mockProgress && mockProgress.inProgressCount > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel="Devam eden denemeye dön" onPress={onMocks} style={[s.btnSoft, { marginTop: 12 }]}>
                <Text style={s.btnSoftText}>Devam eden deneme var ({mockProgress.inProgressCount})</Text>
              </Pressable>
            )}
          </View>
        )}
        {mockSubjectStats && mockSubjectStats.some((g) => g.correct + g.wrong + g.blank > 0) && (
          <>
            <SectionTitle text="Deneme ders bazlı toplam başarı" />
            {mockSubjectStats.map((g) => (
              <View key={g.id} style={s.card}>
                <View style={s.row}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{g.name}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
                </View>
                <Text style={s.note}>{g.correct} doğru · {g.wrong} yanlış · {g.blank} boş</Text>
              </View>
            ))}
          </>
        )}

        <SectionTitle text="Ders bazlı başarı" />
        {stats.bySubject.length === 0 && <EmptyState title="Henüz veri yok" body="Test çözdükçe ders bazlı ilerlemen burada görünür." />}
        {stats.bySubject.map((g) => {
          const subj = getSubject(g.id);
          return (
            <View key={g.id} style={s.card}>
              <View style={s.row}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{subj ? subj.name : g.id}</Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
              </View>
              <Text style={s.note}>{g.solved} çözüldü · {g.correct} doğru · {g.wrong} yanlış</Text>
            </View>
          );
        })}

        <SectionTitle text="Konu bazlı başarı" />
        {stats.byTopic.length === 0 && <EmptyState title="Henüz veri yok" body="Test çözdükçe konu bazlı ilerlemen burada görünür." />}
        {stats.byTopic.map((g) => {
          const topic = getTopicById(g.id);
          return (
            <View key={g.id} style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginTop: 8 }}>
              <View style={s.row}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink, flex: 1 }}>{topic ? topic.name : g.id}</Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
              </View>
              <Text style={s.note}>{topic ? topic.subjectName : ''} · {g.solved} çözüldü</Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- AYARLAR ----------------

export function SettingsScreen({ dailyGoal, dailyGoalMinutes, onChangeGoal, onChangeGoalMinutes, appVersion, contentVersion, onBack, onAccount, account, scratchpadEnabled, onChangeScratchpad, onClearSketches }) {
  const goals = [10, 20, 30, 50];
  const minuteGoals = [0, 15, 30, 60];
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Ayarlar" />
        <Text style={s.label}>Günlük soru hedefi</Text>
        <View style={s.chipRow}>
          {goals.map((g) => (
            <Pressable
              key={g}
              accessibilityRole="button"
              accessibilityState={{ selected: dailyGoal === g }}
              accessibilityLabel={`Günlük hedef ${g} soru`}
              onPress={() => onChangeGoal(g)}
              style={[s.chip, dailyGoal === g && s.chipActive]}
            >
              <Text style={[s.chipText, dailyGoal === g && s.chipTextActive]}>{g}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.note}>Hedef, ana ekrandaki bugün çözülen sayaçta kullanılır ve yerel kayıtlardan hesaplanır.</Text>

        <Text style={[s.label, { marginTop: 16 }]}>Günlük dakika hedefi (isteğe bağlı)</Text>
        <View style={s.chipRow}>
          {minuteGoals.map((g) => (
            <Pressable
              key={g}
              accessibilityRole="button"
              accessibilityState={{ selected: dailyGoalMinutes === g }}
              accessibilityLabel={g === 0 ? 'Dakika hedefi kapalı' : `Günlük hedef ${g} dakika`}
              onPress={() => onChangeGoalMinutes(g)}
              style={[s.chip, dailyGoalMinutes === g && s.chipActive]}
            >
              <Text style={[s.chipText, dailyGoalMinutes === g && s.chipTextActive]}>{g === 0 ? 'Kapalı' : `${g} dk`}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.note}>Dakika hedefi, bugün soru çözümünde geçirilen süreden hesaplanır.</Text>

        <SectionTitle text="Hesap ve Yedekleme" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hesap ve yedekleme ekranı"
          onPress={onAccount}
          style={[s.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
        >
          <View>
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>Hesap ve Yedekleme</Text>
            <Text style={{ fontSize: 11, color: C.muted, marginTop: 4, maxWidth: 220 }}>
              {account && account.status === 'signed-in'
                ? `${account.email || 'Hesap bağlı'} · Son senkronizasyon ${account.lastSyncAt ? 'yapıldı' : '—'}`
                : 'Hesap açıp cihazlar arasında senkronize edebilirsin'}
            </Text>
          </View>
          <Text style={{ fontSize: 20, color: C.primary, fontWeight: '800' }}>›</Text>
        </Pressable>
        <Text style={s.note}>
          Hesap açmak isteğe bağlıdır. Hesapsız çözülen sorular ve ilerleme yalnızca bu cihazda kalır.
        </Text>

        <SectionTitle text="Karalama Defteri" />
        <View style={s.card}>
          <View style={[s.row, { marginTop: 0 }]}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>Sorularda karalama</Text>
              <Text style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                Soru ve deneme ekranlarındaki ✎ butonuyla parmakla çizim yapabilirsin.
              </Text>
            </View>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: scratchpadEnabled }}
              accessibilityLabel={scratchpadEnabled ? 'Karalama defterini kapat' : 'Karalama defterini aç'}
              onPress={() => onChangeScratchpad(!scratchpadEnabled)}
              style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: scratchpadEnabled ? C.primary : '#C9C2D3', justifyContent: 'center', padding: 3 }}
            >
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFF', alignSelf: scratchpadEnabled ? 'flex-end' : 'flex-start' }} />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tüm karalamaları sil"
            onPress={onClearSketches}
            style={{ marginTop: 14, borderWidth: 1.5, borderColor: C.bad, borderRadius: 14, paddingVertical: 11, alignItems: 'center' }}
          >
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.bad }}>Tüm karalamaları sil</Text>
          </Pressable>
        </View>
        <Text style={s.note}>
          Karalamalar yalnızca cihazda saklanır ve her soru için ayrı kaydedilir. "Tüm karalamaları sil" geri alınamaz.
        </Text>

        <SectionTitle text="Uygulama" />
        <View style={s.card}>
          <View style={[s.row, { marginTop: 0 }]}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>Sürüm</Text>
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>{appVersion}</Text>
          </View>
          <View style={[s.row, { marginTop: 10 }]}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>İçerik sürümü</Text>
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>{contentVersion}</Text>
          </View>
          <Text style={[s.note, { marginTop: 12 }]}>
            Uygulama internet olmadan çalışır: sorular, cevaplar, sonuçlar ve ilerleme cihazda saklanır.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- ALT SEKME BAR ----------------

export function BottomBar({ active, onChange }) {
  const items = [
    { id: 'Ders', label: 'Ders' },
    { id: 'Denemeler', label: 'Denemeler' },
    { id: 'İlerleme', label: 'İlerleme' },
    { id: 'Ayarlar', label: 'Ayarlar' },
  ];
  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 76, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: C.border, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
      {items.map((item) => (
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: active === item.id }} accessibilityLabel={`${item.label} sekmesi`} key={item.id} onPress={() => onChange(item.id)} style={{ alignItems: 'center', minWidth: 64, paddingVertical: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: active === item.id ? C.primary : '#A19BA8' }}>{item.label}</Text>
          <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 6, backgroundColor: active === item.id ? C.accent : 'transparent' }} />
        </Pressable>
      ))}
    </View>
  );
}
