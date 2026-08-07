// Faz 3 — tam deneme ekranları. Storage yok; tüm veri props ile gelir.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, s, Tag, EmptyState, Header, SectionTitle } from './screens';
import { getQuestion, getSubject, getTopicById } from './content-data';
import { countMockBlanks, difficultyLabel, getRemainingMs, mockQuestionState } from './mock-core';
import { ScratchPadModal } from './components/scratchpad/ScratchPadModal';

const D = {
  okBg: C.okBg,
  ok: C.ok,
  badBg: C.badBg,
  bad: C.bad,
  blank: '#8E8A96',
  blankBg: '#ECEAEF',
};

function formatClock(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const sec = totalSeconds % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatClockLong(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const sec = totalSeconds % 60;
  return `${h} saat ${m} dakika ${sec} saniye`;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('tr-TR');
  } catch {
    return iso;
  }
}

function statusTone(status) {
  if (status === 'published') return 'ok';
  if (status === 'draft') return 'neutral';
  return 'neutral';
}

function statusLabel(status) {
  if (status === 'published') return 'Yayında';
  if (status === 'draft') return 'Taslak';
  if (status === 'archived') return 'Arşiv';
  return status || 'Bilinmiyor';
}

// ---------------- DENEMELER LİSTESİ ----------------

export function MockListScreen({ mocks, attempts, onOpen, onResume, onBack }) {
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('seq');
  const [packageFilter, setPackageFilter] = useState(null);
  const activeAttempt = attempts.find((a) => a.status === 'in_progress') || null;

  const summaryFor = (mockId) => {
    const own = attempts.filter((a) => a.mockId === mockId && a.status === 'completed');
    const last = own.length ? own[own.length - 1] : null;
    const best = own.length ? Math.max(...own.map((a) => a.net)) : null;
    return { solved: own.length > 0, lastNet: last ? last.net : null, bestNet: best, best: best != null ? best : -Infinity };
  };

  const packageIds = useMemo(() => {
    const set = new Set();
    for (const m of mocks) set.add(m.packageId || 'core-bundle');
    return [...set].sort();
  }, [mocks]);

  const visible = useMemo(() => {
    let list = mocks.map((m) => ({ mock: m, sum: summaryFor(m.mockId) }));
    if (filter === 'unsolved') list = list.filter((x) => !x.sum.solved);
    else if (filter === 'solved') list = list.filter((x) => x.sum.solved);
    else if (filter === 'current') list = list.filter((x) => x.mock.questionIds.some((qid) => getQuestion(qid) && getQuestion(qid).subjectId === 'guncel-bilgiler'));
    if (packageFilter) list = list.filter((x) => (x.mock.packageId || 'core-bundle') === packageFilter);
    if (sort === 'net') list = [...list].sort((a, b) => b.sum.best - a.sum.best);
    else list = [...list].sort((a, b) => (a.mock.sequence || 0) - (b.mock.sequence || 0));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mocks, attempts, filter, sort, packageFilter]);

  const filterChips = [
    { id: 'all', label: 'Tümü' },
    { id: 'unsolved', label: 'Çözülmeyen' },
    { id: 'solved', label: 'Çözülen' },
    { id: 'current', label: 'Güncel içeren' },
  ];

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Tam Denemeler" />

        {activeAttempt && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Devam eden deneme, devam et`}
            onPress={() => onResume(activeAttempt.attemptId)}
            style={{ backgroundColor: '#F8E5D4', borderRadius: 20, padding: 18, marginTop: 12 }}
          >
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, color: C.warn, fontWeight: '800' }}>DEVAM EDEN DENEME</Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 4 }} numberOfLines={1}>
                  {mocks.find((m) => m.id === activeAttempt.mockId)?.title || 'Deneme'}
                </Text>
              </View>
              <View style={{ backgroundColor: C.primary, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16 }}>
                <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>Devam et ›</Text>
              </View>
            </View>
          </Pressable>
        )}

        {mocks.length === 0 && (
          <EmptyState
            title="Deneme paketi bulunamadı"
            body="Cihazda tam deneme içeriği yok. Deneme paketi yüklenmeden deneme çözülemez; internet olmadan da içerik paketi cihazda yüklü olmalıdır."
          />
        )}

        {mocks.length > 0 && (
          <>
            <View style={s.chipRow}>
              {filterChips.map((c) => (
                <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: filter === c.id }} onPress={() => setFilter(c.id)} style={[s.chip, filter === c.id && s.chipActive]}>
                  <Text style={[s.chipText, filter === c.id && s.chipTextActive]}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {packageIds.map((pid) => (
                <Pressable key={pid} accessibilityRole="button" accessibilityState={{ selected: packageFilter === pid }} onPress={() => setPackageFilter(packageFilter === pid ? null : pid)} style={[s.chip, packageFilter === pid && s.chipActive]}>
                  <Text style={[s.chipText, packageFilter === pid && s.chipTextActive]}>{pid === 'core-bundle' ? 'Çekirdek' : pid}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityState={{ selected: sort === 'net' }} onPress={() => setSort(sort === 'net' ? 'seq' : 'net')} style={[s.chip, sort === 'net' && s.chipActive]}>
                <Text style={[s.chipText, sort === 'net' && s.chipTextActive]}>{sort === 'net' ? 'En iyi net ↑' : 'Numara'}</Text>
              </Pressable>
            </View>
          </>
        )}

        {visible.length === 0 && mocks.length > 0 && (
          <EmptyState title="Filtreyle eşleşen deneme yok" body="Filtreleri değiştirerek tüm denemeleri görebilirsin." />
        )}

        {visible.map(({ mock, sum }) => {
          const total = mock.questionIds.length;
          return (
            <Pressable
              key={mock.id}
              accessibilityRole="button"
              accessibilityLabel={`Deneme ${mock.sequence}: ${mock.title}, ${total} soru, ${mock.durationMinutes} dakika, ${sum.solved ? 'daha önce çözüldü, son net ' + sum.lastNet : 'henüz çözülmedi'}`}
              onPress={() => onOpen(mock.id)}
              style={{ backgroundColor: C.card, borderRadius: 20, padding: 18, marginTop: 12 }}
            >
              <View style={s.row}>
                <View style={{ backgroundColor: C.primarySoft, borderRadius: 12, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: C.primary }}>D{mock.sequence}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }} numberOfLines={1}>{mock.title}</Text>
                  <Text style={s.note}>{total} soru · {mock.durationMinutes} dakika · {difficultyLabel(mock)} zorluk{mock.packageId ? ` · ${mock.packageId}` : ''}</Text>
                </View>
                <Tag text={statusLabel(mock.status)} tone={statusTone(mock.status)} />
              </View>
              <View style={{ borderTopWidth: 1, borderTopColor: '#F0EBF4', marginTop: 12, paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>{sum.solved ? 'Çözüldü' : 'Çözülmedi'}</Text>
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>
                  Son net: {sum.lastNet != null ? sum.lastNet : '—'} · En iyi: {sum.bestNet != null ? sum.bestNet : '—'}
                </Text>
              </View>
            </Pressable>
          );
        })}

        <Text style={s.note}>Denemeler içerik paketinden okunur; bu sürümde listelenen kayıtlar motor testi için fikstür/taslak içeriktir.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- DENEME DETAY ----------------

export function MockDetailScreen({ mock, questions, subjectCounts, onStart, onBack }) {
  const total = mock.questionIds.length;
  const missingContent = questions.length !== total;
  const hasFixture = mock.status === 'draft';

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title={`Deneme ${mock.sequence}`} />

        <View style={{ backgroundColor: C.primary, borderRadius: 24, padding: 21, marginTop: 12 }}>
          <Text style={{ fontSize: 10, letterSpacing: 1.5, color: '#D4CBE3', fontWeight: '800' }}>DENEME {mock.sequence} · {statusLabel(mock.status)}</Text>
          <Text style={{ fontSize: 20, color: '#FFFDF8', fontWeight: '800', marginTop: 8 }}>{mock.title}</Text>
          <View style={{ flexDirection: 'row', marginTop: 14, gap: 18 }}>
            <View>
              <Text style={{ fontSize: 20, color: '#FFFDF8', fontWeight: '800' }}>{total}</Text>
              <Text style={{ fontSize: 11, color: '#D4CBE3', fontWeight: '700' }}>Soru</Text>
            </View>
            <View>
              <Text style={{ fontSize: 20, color: '#FFFDF8', fontWeight: '800' }}>{mock.durationMinutes}</Text>
              <Text style={{ fontSize: 11, color: '#D4CBE3', fontWeight: '700' }}>Dakika</Text>
            </View>
            <View>
              <Text style={{ fontSize: 20, color: '#FFFDF8', fontWeight: '800' }}>{difficultyLabel(mock)}</Text>
              <Text style={{ fontSize: 11, color: '#D4CBE3', fontWeight: '700' }}>Zorluk</Text>
            </View>
          </View>
        </View>

        <SectionTitle text="Ders dağılımı" />
        {subjectCounts.length === 0 && <EmptyState title="Dağılım yok" body="Bu denemede tanımlı soru içeriği bulunamadı." />}
        {subjectCounts.map((sc) => (
          <View key={sc.id} style={s.card}>
            <View style={s.row}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{sc.name}</Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.primary }}>{sc.count} soru</Text>
            </View>
          </View>
        ))}

        <View style={{ backgroundColor: C.warnBg, borderRadius: 16, padding: 16, marginTop: 18 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: C.warn }}>Deneme sürelidir</Text>
          <Text style={{ fontSize: 12, lineHeight: 19, color: C.ink, marginTop: 6 }}>
            Deneme sırasında cevap ve açıklamalar gösterilmez. Süre dolduğunda deneme otomatik teslim edilir. Deneme daha sonra kaldığı yerden devam ettirilebilir.
          </Text>
        </View>

        {hasFixture && (
          <View style={{ backgroundColor: C.primarySoft, borderRadius: 16, padding: 16, marginTop: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: C.primary }}>Fikstür / taslak içerik</Text>
            <Text style={{ fontSize: 12, lineHeight: 19, color: C.ink, marginTop: 6 }}>
              Bu kayıt deneme motorunu test etmek için hazırlanmış taslaktır; yayımlanabilir resmî deneme içeriği değildir.
            </Text>
          </View>
        )}

        {missingContent && (
          <EmptyState title="İçerik eksik" body="Denemedeki sorulardan bazıları bu sürümde bulunamadı. Deneme başlatılamaz; içerik paketi güncellenmeli." />
        )}

        {!missingContent && (
          <View style={{ gap: 10, marginTop: 18 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Denemeyi başlat" onPress={onStart} style={s.btn}>
              <Text style={s.btnText}>Denemeyi başlat</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- TAM DENEME SINAV EKRANI ----------------

function MockNavPanel({ attempt, totalCount, currentIndex, onGoTo }) {
  const cellStyle = (index) => {
    const state = mockQuestionState(attempt, attempt.questionIds[index]);
    const isCurrent = index === currentIndex;
    if (state.answered && state.flagged) return { bg: C.primary, border: '#E0994F', symbol: '✓ ▲', label: 'cevaplandı ve işaretlendi' };
    if (state.flagged) return { bg: C.card, border: '#E0994F', symbol: '▲', label: 'işaretlendi' };
    if (state.answered) return { bg: C.primary, border: 'transparent', symbol: '✓', label: 'cevaplandı' };
    return { bg: C.card, border: '#D8CFE3', symbol: '', label: 'cevaplanmadı' };
  };

  return (
    <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 16, marginTop: 12 }}>
      <View style={s.row}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>Soru navigasyonu</Text>
        <Text style={{ fontSize: 12, color: C.muted, fontWeight: '700' }}>{totalCount} soru</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {attempt.questionIds.map((qid, index) => {
          const st = cellStyle(index);
          const isCurrent = index === currentIndex;
          return (
            <Pressable
              key={qid}
              accessibilityRole="button"
              accessibilityLabel={`${index + 1}. soru, ${st.label}${isCurrent ? ', mevcut soru' : ''}`}
              onPress={() => onGoTo(index)}
              style={{
                width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                backgroundColor: st.bg, borderWidth: isCurrent ? 3 : 1.5, borderColor: isCurrent ? C.ink : st.border,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: st.bg === C.primary ? '#FFF' : C.ink }}>{index + 1}</Text>
              {st.symbol !== '' && (
                <Text style={{ position: 'absolute', top: -9, right: -2, fontSize: 10, fontWeight: '800', color: '#E0994F', backgroundColor: '#FFF', borderRadius: 6, paddingHorizontal: 3 }}>
                  {st.symbol}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: C.primary }} />
          <Text style={{ fontSize: 11, color: C.muted, fontWeight: '700' }}>Cevaplandı</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1.5, borderColor: '#E0994F', backgroundColor: C.card }} />
          <Text style={{ fontSize: 11, color: C.muted, fontWeight: '700' }}>İşaretli</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1.5, borderColor: '#D8CFE3', backgroundColor: C.card }} />
          <Text style={{ fontSize: 11, color: C.muted, fontWeight: '700' }}>Boş</Text>
        </View>
      </View>
    </View>
  );
}

export function MockExamScreen({ attempt, question, subjectName, topicName, totalCount, onSelect, onPrev, onNext, onGoTo, onToggleFlag, onFinish, onAutoSubmit, onQuit, scratchpadEnabled }) {
  const [remainingMs, setRemainingMs] = useState(() => getRemainingMs(attempt));
  const [showNav, setShowNav] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;

  const autoSubmitRef = useRef(onAutoSubmit);
  autoSubmitRef.current = onAutoSubmit;

  const submitIfExpired = useCallback(() => {
    const now = new Date();
    const rem = getRemainingMs(attemptRef.current, now);
    setRemainingMs(rem);
    if (rem === 0) autoSubmitRef.current();
  }, []);

  useEffect(() => {
    submitIfExpired();
    const interval = setInterval(() => {
      const rem = getRemainingMs(attemptRef.current, new Date());
      setRemainingMs(rem);
      if (rem === 0) autoSubmitRef.current();
    }, 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') submitIfExpired();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [submitIfExpired]);

  const state = mockQuestionState(attempt, question.id);
  const selected = attempt.answers[question.id] || null;
  const index = attempt.currentIndex;
  const blanks = countMockBlanks(attempt);
  const expired = remainingMs === 0;
  const lowTime = !expired && remainingMs < 5 * 60 * 1000;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }}>
        <View style={s.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Denemeden çık; ilerleme kaydedilir" onPress={onQuit} hitSlop={12} style={{ padding: 4 }}>
            <Text style={{ fontSize: 22, color: C.primary, fontWeight: '800' }}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Text style={{ fontSize: 10, letterSpacing: 1.5, color: C.faint, fontWeight: '800' }}>KALAN SÜRE</Text>
            <Text
              accessibilityLabel={`Kalan süre ${formatClockLong(remainingMs)}`}
              style={{ fontSize: 20, fontWeight: '800', color: expired ? C.bad : lowTime ? C.warn : C.ink }}
            >
              {formatClock(remainingMs)}
            </Text>
          </View>
          {scratchpadEnabled && (
            <Pressable accessibilityRole="button" accessibilityLabel="Karalama defterini aç" onPress={() => setScratchOpen(true)} hitSlop={12} style={{ padding: 6, marginRight: 6 }}>
              <Text style={{ fontSize: 20, color: C.primary, fontWeight: '800' }}>✎</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={state.flagged ? 'Soruyu işaretten çıkar' : 'Soruyu işaretle'}
            accessibilityState={{ selected: state.flagged }}
            onPress={onToggleFlag}
            hitSlop={12}
            style={{ padding: 6, borderRadius: 10, backgroundColor: state.flagged ? '#F8E5D4' : 'transparent' }}
          >
            <Text style={{ fontSize: 20, fontWeight: '800', color: state.flagged ? C.warn : '#C5B6D7' }}>▲</Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <Tag text={`${index + 1} / ${totalCount}`} tone="neutral" />
          <Tag text={subjectName} tone="neutral" />
          <Tag text={topicName} tone="neutral" />
          {state.flagged && <Tag text="İşaretli" tone="warning" />}
        </View>

        <Text style={{ fontSize: 19, lineHeight: 29, color: C.ink, fontWeight: '800', marginTop: 18 }}>{question.prompt}</Text>

        <View style={{ marginTop: 16 }}>
          {question.options.map((opt) => {
            const isSelected = selected === opt.id;
            return (
              <Pressable
                key={opt.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${opt.id} seçeneği: ${opt.text}`}
                onPress={() => onSelect(opt.id)}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isSelected ? '#EFE9F7' : C.card, borderRadius: 16, borderWidth: 2, borderColor: isSelected ? C.primary : '#E8E2EE', padding: 14, marginTop: 10 }}
              >
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D8CFE3' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: isSelected ? C.primary : C.muted }}>{opt.id}</Text>
                </View>
                <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, flex: 1, marginLeft: 12 }}>{opt.text}</Text>
              </Pressable>
            );
          })}
        </View>

        {showNav && (
          <MockNavPanel
            attempt={attempt}
            totalCount={totalCount}
            currentIndex={index}
            onGoTo={onGoTo}
          />
        )}
        {showNav && (
          <Pressable accessibilityRole="button" accessibilityLabel="Soru navigasyonunu kapat" onPress={() => setShowNav(false)} style={s.btnSoft}>
            <Text style={s.btnSoftText}>Navigasyonu kapat</Text>
          </Pressable>
        )}
      </ScrollView>

      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#E8E2EE', padding: 12, paddingBottom: 18 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Önceki soru" accessibilityState={{ disabled: index === 0 }} disabled={index === 0} onPress={onPrev} style={[styles.bottomBtn, { backgroundColor: C.primarySoft, opacity: index === 0 ? 0.5 : 1 }]}>
            <Text style={{ color: C.primary, fontWeight: '800', fontSize: 13 }}>‹ Önceki</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Soru navigasyonunu aç" onPress={() => setShowNav(!showNav)} style={[styles.bottomBtn, { backgroundColor: '#F8E5D4' }]}>
            <Text style={{ color: C.warn, fontWeight: '800', fontSize: 13 }}>Soru listesi</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Sonraki soru" disabled={index >= totalCount - 1} onPress={onNext} style={[styles.bottomBtn, { backgroundColor: C.primary, opacity: index >= totalCount - 1 ? 0.5 : 1 }]}>
            <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>Sonraki ›</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Denemeyi bitir" onPress={() => setShowConfirm(true)} style={[styles.bottomBtn, { marginTop: 8, backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.bad }]}>
          <Text style={{ color: C.bad, fontWeight: '800', fontSize: 13 }}>Denemeyi bitir</Text>
        </Pressable>
      </View>

      {showConfirm && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(48,42,54,0.45)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: C.card, borderRadius: 22, padding: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>Deneme teslim edilsin mi?</Text>
            <Text style={{ fontSize: 13, lineHeight: 20, color: C.muted, marginTop: 8 }}>
              {blanks > 0
                ? `${blanks} soru boş bırakıldı. Boş sorular teslim edilirse yanlış sayılmaz.`
                : 'Tüm sorular cevaplandı.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Teslim etmekten vazgeç" onPress={() => setShowConfirm(false)} style={[s.btnSoft, { flex: 1 }]}>
                <Text style={s.btnSoftText}>Vazgeç</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Denemeyi teslim et" onPress={() => { setShowConfirm(false); onFinish(); }} style={[s.btn, { flex: 1 }]}>
                <Text style={s.btnText}>Teslim et</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {scratchpadEnabled && (
        <ScratchPadModal visible={scratchOpen} questionId={question.id} onClose={() => setScratchOpen(false)} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bottomBtn: { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});

// ---------------- SONUÇ ----------------

export function MockResultScreen({ mock, attempt, result, onReviewWrong, onReviewBlank, onRetry, onBack }) {
  const blanks = attempt.blankCount;
  const wrongs = attempt.wrongCount;
  const usedMin = Math.max(1, Math.round(((attempt.completedAt ? new Date(attempt.completedAt).getTime() - new Date(attempt.startedAt).getTime() : 0) / 60000)));

  const statBox = (label, value, color, bg) => (
    <View style={{ flex: 1, backgroundColor: bg, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}>
      <Text style={{ fontSize: 20, fontWeight: '800', color }}>{value}</Text>
      <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 2 }}>{label}</Text>
    </View>
  );

  const weakTopics = result.byTopic.slice(0, 5);

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Deneme Sonucu" />

        <View style={{ backgroundColor: C.primary, borderRadius: 24, padding: 21, marginTop: 12 }}>
          <Text style={{ fontSize: 10, letterSpacing: 1.5, color: '#D4CBE3', fontWeight: '800' }}>TAMAMLANDI · {formatDate(attempt.completedAt)}</Text>
          <Text style={{ fontSize: 19, color: '#FFFDF8', fontWeight: '800', marginTop: 6 }} numberOfLines={2}>{mock.title}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14 }}>
            <View>
              <Text style={{ fontSize: 12, color: '#D4CBE3', fontWeight: '700' }}>Net</Text>
              <Text style={{ fontSize: 38, color: '#FFFDF8', fontWeight: '800' }}>{attempt.net}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 12, color: '#D4CBE3', fontWeight: '700' }}>Başarı</Text>
              <Text style={{ fontSize: 24, color: '#FFFDF8', fontWeight: '800' }}>%{attempt.percentage}</Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: '#D4CBE3', marginTop: 10 }}>
            Süre kullanımı: {usedMin} dk {attempt.autoSubmitted ? '· süre doldu, otomatik teslim edildi' : ''}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {statBox('Doğru', attempt.correctCount, C.ok, C.okBg)}
          {statBox('Yanlış', attempt.wrongCount, C.bad, C.badBg)}
          {statBox('Boş', attempt.blankCount, C.muted, D.blankBg)}
        </View>

        <View style={{ backgroundColor: C.primarySoft, borderRadius: 16, padding: 14, marginTop: 14 }}>
          <Text style={{ fontSize: 12, lineHeight: 18, color: C.primary, fontWeight: '700' }}>
            Bu sonuç uygulama içi net ve başarı analizidir. ÖSYM'nin resmî puanı değildir.
          </Text>
        </View>

        <SectionTitle text="Genel Yetenek / Genel Kültür" />
        {result.bySection.map((g) => (
          <View key={g.id} style={s.card}>
            <View style={s.row}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{g.name}</Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
            </View>
            <Text style={s.note}>{g.correct} doğru · {g.wrong} yanlış · {g.blank} boş · net {g.net}</Text>
          </View>
        ))}

        <SectionTitle text="Ders bazlı sonuç" />
        {result.bySubject.map((g) => (
          <View key={g.id} style={s.card}>
            <View style={s.row}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{g.name}</Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.primary }}>%{g.percent}</Text>
            </View>
            <Text style={s.note}>{g.correct} doğru · {g.wrong} yanlış · {g.blank} boş · net {g.net}</Text>
          </View>
        ))}

        {weakTopics.length > 0 && (
          <>
            <SectionTitle text="Konu bazlı zayıf alanlar" />
            {weakTopics.map((g) => {
              const topic = getTopicById(g.id);
              return (
                <View key={g.id} style={{ backgroundColor: g.percent < 50 ? C.badBg : C.card, borderRadius: 16, padding: 14, marginTop: 8 }}>
                  <View style={s.row}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink, flex: 1 }}>{topic ? topic.name : g.id}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: g.percent < 50 ? C.bad : C.primary }}>%{g.percent}</Text>
                  </View>
                  <Text style={s.note}>{topic ? topic.subjectName : ''} · {g.correct} doğru · {g.wrong} yanlış · {g.blank} boş</Text>
                </View>
              );
            })}
          </>
        )}

        <View style={{ gap: 10, marginTop: 22 }}>
          {wrongs > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel={`${wrongs} yanlış soruyu incele`} onPress={onReviewWrong} style={s.btnSoft}>
              <Text style={s.btnSoftText}>Yanlış soruları incele ({wrongs})</Text>
            </Pressable>
          )}
          {blanks > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel={`${blanks} boş soruyu incele`} onPress={onReviewBlank} style={s.btnSoft}>
              <Text style={s.btnSoftText}>Boş soruları incele ({blanks})</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Denemeyi tekrar çöz" onPress={onRetry} style={s.btn}>
            <Text style={s.btnText}>Denemeyi tekrar çöz</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Denemeler listesine dön" onPress={onBack} style={s.btnSoft}>
            <Text style={s.btnSoftText}>Denemeler listesine dön</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- YANLIŞ / BOŞ İNCELEME ----------------

export function MockReviewScreen({ items, onBack }) {
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Header onBack={onBack} title="Soru İnceleme" />
        {items.length === 0 && <EmptyState title="Gösterilecek soru yok" body="Bu kategoride soru bulunmuyor." />}
        {items.map(({ question, selectedOptionId }) => {
          const isBlank = selectedOptionId == null;
          const correctText = question.options.find((o) => o.id === question.correctOptionId)?.text || question.correctOptionId;
          return (
            <View key={question.id} style={s.card}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <Tag text={question.subjectId === 'guncel-bilgiler' ? 'Güncel Bilgiler' : (getSubject(question.subjectId) || { name: question.subjectId }).name} tone="neutral" />
                {isBlank ? <Tag text="Boş" tone="neutral" /> : <Tag text="Yanlış" tone="bad" />}
              </View>
              <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, fontWeight: '800', marginTop: 12 }}>{question.prompt}</Text>
              {isBlank ? (
                <Text style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>Cevap verilmedi.</Text>
              ) : (
                <Text style={{ fontSize: 12, color: C.bad, marginTop: 8 }}>Senin cevabın: {selectedOptionId}</Text>
              )}
              <Text style={{ fontSize: 12, color: C.ok, marginTop: 4 }}>Doğru cevap: {question.correctOptionId} — {correctText}</Text>
              <Text style={{ fontSize: 13, lineHeight: 20, color: C.muted, marginTop: 10 }}>{question.explanation}</Text>
              {question.source && (
                <Text style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>
                  Kaynak: {question.source.institution}{question.source.title ? ` · ${question.source.title}` : ''}
                </Text>
              )}
              {question.subjectId === 'guncel-bilgiler' && question.factDate && (
                <Text style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Bilgi tarihi: {question.factDate}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
