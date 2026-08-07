import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Share, StatusBar, StyleSheet, View } from 'react-native';
import {
  HomeScreen, TestSetupScreen, QuizScreen, ResultScreen, ReviewScreen,
  WrongScreen, FavoritesScreen, ProgressScreen, SettingsScreen, BottomBar,
} from './src/screens';
import {
  MockListScreen, MockDetailScreen, MockExamScreen, MockResultScreen, MockReviewScreen,
} from './src/mock-screens';
import { PackageCatalogScreen, SearchScreen } from './src/library-screens';
import { AccountScreen } from './src/account-screens';
import { mapAuthError } from './src/account-core';
import {
  getAccountSnapshot, signIn, signUp, signOut, deleteAccount,
  syncNow, transferLocalData, exportUserData,
} from './src/cloud-service';
import { buildQuestionPool, getAllQuestions, getQuestion, getSubject, getTopic, canResume, QUESTION_CONTENT_VERSION, getMockDefinitions, getMockDefinition, getMockQuestions, EXAM, CURRICULUM } from './src/content-data';
import { computeOverallStats, getTodayCount, getWrongQuestionIds, getLastAttempt, computeMockProgress, sumMockSubjectStats, computeStreak, lastStudyDay, last7Days, getTodayMinutes } from './src/stats';
import { setMockAnswer, toggleMockFlag } from './src/mock-core';
import { fetchManifest, downloadPackage, activatePackage, requiresUserConfirmation } from './src/package-service';
import * as repo from './src/repository';
import { checkForUpdate } from './update-service';
import appConfig from './app.json';

const APP_VERSION = appConfig.expo.version;

export default function App() {
  const [data, setData] = useState(null);
  const [route, setRoute] = useState({ name: 'home' });
  const [tab, setTab] = useState('Ders');
  const [catalog, setCatalog] = useState({ manifest: null, error: null });
  const [downloadingId, setDownloadingId] = useState(null);
  const [account, setAccount] = useState(null);

  const pool = useMemo(() => buildQuestionPool(), []);
  const installedPackages = useMemo(() => (data && data.installedPackages) || [], [data]);
  const activeQuestions = useMemo(() => repo.getActiveQuestions(installedPackages), [installedPackages]);
  const refresh = useCallback(async () => setData(await repo.loadAll()), []);
  const refreshAccount = useCallback(async () => setAccount(await getAccountSnapshot()), []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    let cancelled = false;
    refreshAccount();
    // Açılışta güvenli senkronizasyon: girişliyse ve yapılandırma varsa arka planda dene.
    getAccountSnapshot().then((snap) => {
      if (cancelled) return;
      if (snap.status === 'signed-in' || snap.status === 'sync-error') {
        syncNow({ onState: (s) => { if (s.syncing === false) refreshAccount(); } });
      }
    });
    return () => { cancelled = true; };
  }, [refreshAccount]);

  const goHome = useCallback(() => { setTab('Ders'); setRoute({ name: 'home' }); }, []);

  const goQuiz = useCallback(async (result) => {
    if (result.insufficient) {
      Alert.alert('Yeterli soru yok', `Bu kategoride test oluÅŸturulamÄ±yor (mevcut: ${result.available} soru).`);
      return;
    }
    await refresh();
    setRoute({ name: 'quiz', session: result });
  }, [refresh]);

  const handleStart = useCallback(async (input) => {
    const result = await repo.startSession({
      ...input,
      wrongIds: getWrongQuestionIds(data ? data.attempts : []),
      favoriteIds: data ? data.favorites : [],
    });
    goQuiz(result);
  }, [data, goQuiz]);

  const handleAnswer = useCallback(async ({ selectedOptionId, durationMs }) => {
    const session = route.session;
    const { session: next, attempt, completed } = await repo.recordAnswer({ session, selectedOptionId, durationMs });
    setData((prev) => ({
      ...prev,
      attempts: [...(prev ? prev.attempts : []), attempt],
      activeSession: completed ? null : next,
    }));
    setRoute({ name: completed ? 'result' : 'quiz', session: next });
  }, [route.session]);

  const handleQuit = useCallback(() => { goHome(); refresh(); }, [goHome, refresh]);

  const handleToggleFavorite = useCallback(async (questionId) => {
    const isFav = data.favorites.includes(questionId);
    const favorites = isFav ? await repo.removeFavorite(questionId) : await repo.addFavorite(questionId);
    setData((prev) => ({ ...prev, favorites }));
  }, [data]);

  const handleRetry = useCallback(async (session) => {
    goQuiz(await repo.startSessionWithIds(session.questionIds, 'retry'));
  }, [goQuiz]);

  const handleSolveOne = useCallback(async (questionId) => {
    goQuiz(await repo.startSessionWithIds([questionId], 'single'));
  }, [goQuiz]);

  const handleSolveWrong = useCallback(async (count) => {
    goQuiz(await repo.startSession({ mode: 'wrong', count, wrongIds: getWrongQuestionIds(data.attempts) }));
  }, [data, goQuiz]);

  const handleFavoriteQuiz = useCallback(async (count) => {
    goQuiz(await repo.startSession({ mode: 'favorite', count, favoriteIds: data.favorites }));
  }, [data, goQuiz]);

  const handleChangeGoal = useCallback(async (goal) => {
    const settings = await repo.setDailyGoal(goal);
    setData((prev) => ({ ...prev, settings }));
  }, []);

  const handleChangeGoalMinutes = useCallback(async (minutes) => {
    const settings = await repo.setDailyGoalMinutes(minutes);
    setData((prev) => ({ ...prev, settings }));
  }, []);

  // ---- FAZ 9: KARALAMA DEFTERİ AYARLARI ----

  const handleChangeScratchpad = useCallback(async (enabled) => {
    const settings = await repo.setScratchpadEnabled(enabled);
    setData((prev) => ({ ...prev, settings }));
  }, []);

  const handleClearSketches = useCallback(() => {
    Alert.alert('Tüm karalamaları sil', 'Soru ve denemelerde yaptığın tüm karalamalar cihazdan kalıcı olarak silinir. Bu işlem geri alınamaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async () => {
        await repo.clearAllSketches();
      } },
    ]);
  }, []);

  // ---- FAZ 6: HESAP VE SENKRONİZASYON ----

  const handleSignIn = useCallback(async ({ email, password }) => {
    const res = await signIn({ email, password });
    refreshAccount();
    return res;
  }, [refreshAccount]);

  const handleSignUp = useCallback(async ({ email, password }) => {
    const res = await signUp({ email, password });
    refreshAccount();
    return res;
  }, [refreshAccount]);

  const handleSignOut = useCallback(() => {
    Alert.alert('Çıkış yap', 'Yerel verilerin cihazda kalır; tekrar girişte senkronize olur.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış Yap', style: 'destructive', onPress: async () => { await signOut(); refreshAccount(); } },
    ]);
  }, [refreshAccount]);

  const handleDeleteAccount = useCallback(() => {
    Alert.alert('Hesabı sil', 'Buluttaki tüm verilerin ve cihazdaki senkronizasyon kayıtları silinir. Cihazındaki çalışma verilerin korunur. Bu işlem geri alınamaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Hesabı Sil', style: 'destructive', onPress: async () => {
        const res = await deleteAccount();
        if (!res.ok) Alert.alert('Hesap silinemedi', res.message || mapAuthError(res.error));
        else { await refreshAccount(); await refresh(); Alert.alert('Hesap silindi', 'Bulut verilerin temizlendi.'); }
      } },
    ]);
  }, [refreshAccount, refresh]);

  const handleSyncNow = useCallback(async () => {
    const res = await syncNow({ onState: () => refreshAccount() });
    await refreshAccount();
    if (!res.ok && res.error !== 'busy') {
      Alert.alert('Senkronizasyon', res.message || mapAuthError(res.error));
    } else if (res.ok) {
      Alert.alert('Senkronizasyon', 'Verilerin güncellendi.');
    }
  }, [refreshAccount]);

  const handleTransfer = useCallback(() => {
    Alert.alert('Yerel verileri aktar', 'Cihazındaki tüm deneme sonuçları, cevaplar, favoriler, tekrar durumları ve ayarlar hesabına aktarılır. Yerel verilerin korunur ve kayıtlar çoğaltılmaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Aktar', onPress: async () => {
        const res = await transferLocalData({ onState: () => refreshAccount() });
        await refreshAccount();
        if (res.ok) Alert.alert('Aktarım tamamlandı', 'Yerel verilerin hesabına bağlandı.');
        else Alert.alert('Aktarım yapılamadı', res.message || mapAuthError(res.error));
      } },
    ]);
  }, [refreshAccount]);

  const handleExport = useCallback(async () => {
    try {
      const json = await exportUserData();
      await Share.share({ title: 'Cep Ders — veri dışa aktarımı', message: json });
    } catch {
      Alert.alert('Dışa aktarılamadı', 'Veri dışa aktarılırken bir hata oluştu.');
    }
  }, []);

  // ---- FAZ 5: PAKETLER VE ARAMA ----

  const handleRefreshManifest = useCallback(async () => {
    const result = await fetchManifest();
    if (result.ok) setCatalog({ manifest: result.manifest, error: null });
    else setCatalog((prev) => ({ ...prev, manifest: prev.manifest, error: result.error }));
  }, []);

  const handleInstallPackage = useCallback(async (pkg) => {
    if (requiresUserConfirmation(pkg)) {
      Alert.alert('BÃ¼yÃ¼k paket', `Bu paket ${pkg.sizeBytes / (1024 * 1024)} MB. Ä°ndirmek istediÄŸine emin misin?`, [
        { text: 'VazgeÃ§', style: 'cancel' },
        { text: 'Ä°ndir', onPress: () => doInstall(pkg) },
      ]);
      return;
    }
    doInstall(pkg);
  }, []);

  const doInstall = useCallback(async (pkg) => {
    setDownloadingId(pkg.packageId);
    const result = await downloadPackage(pkg, { onDownloading: (v) => { if (!v) setDownloadingId(null); } });
    if (!result.ok) {
      setDownloadingId(null);
      const messages = {
        'no-url': 'Paket adresi yok.',
        http: 'Paket indirilemedi (sunucu hatasÄ±).',
        invalid: 'Paket iÃ§eriÄŸi geÃ§ersiz.',
        checksum: 'Paket doÄŸrulamasÄ± baÅŸarÄ±sÄ±z (bÃ¼tÃ¼nlÃ¼k hatasÄ±).',
        network: 'Paket indirilemedi. Ä°nternet baÄŸlantÄ±nÄ± kontrol et.',
      };
      Alert.alert('Ä°ndirme baÅŸarÄ±sÄ±z', messages[result.error] || 'Bilinmeyen hata.');
      return;
    }
    await activatePackage(pkg, result.content);
    setDownloadingId(null);
    await refresh();
    Alert.alert('Paket indirildi', `${pkg.packageId} aktif edildi. Eski iÃ§erik korundu.`);
  }, [refresh]);

  const handleTab = useCallback((nextTab) => {
    setTab(nextTab);
    const routeName = nextTab === 'Ders' ? 'home' : nextTab === 'Denemeler' ? 'mock-list' : nextTab === 'Ä°lerleme' ? 'progress' : 'settings';
    setRoute({ name: routeName });
  }, []);

  // ---- FAZ 3: DENEMELER ----

  const goMockExam = useCallback(async (result) => {
    if (result.missing) {
      Alert.alert('Deneme bulunamadÄ±', 'Bu deneme tanÄ±mÄ± iÃ§erik paketinde yok.');
      return;
    }
    if (result.missingContent) {
      Alert.alert('Ä°Ã§erik eksik', 'Denemedeki sorularÄ±n bazÄ±larÄ± cihazda yok. Ä°Ã§erik paketi gÃ¼ncellenmeli.');
      return;
    }
    try {
      await refresh();
    } catch {
      Alert.alert('Deneme aÃ§Ä±lamadÄ±', 'Yerel kayÄ±tlar okunamadÄ±. LÃ¼tfen uygulamayÄ± yeniden baÅŸlat.');
      return;
    }
    setRoute({ name: 'mock-exam', attemptId: result.attempt.attemptId });
  }, [refresh]);

  const handleStartMock = useCallback(async (mockId) => {
    try {
      goMockExam(await repo.startMock(mockId));
    } catch {
      Alert.alert('Deneme baÅŸlatÄ±lamadÄ±', 'Deneme kaydÄ± oluÅŸturulamadÄ±. LÃ¼tfen tekrar dene.');
    }
  }, [goMockExam]);

  const handleResumeMock = useCallback(async (attemptId) => {
    const attempt = await repo.loadMockAttempt(attemptId);
    if (!attempt) return;
    if (attempt.status === 'completed') {
      setRoute({ name: 'mock-result', attemptId });
      return;
    }
    try {
      await refresh();
    } catch {
      // yerel kayÄ±tlar okunamÄ±yorsa attempt zaten bellekte; devam edilebilir
    }
    setRoute({ name: 'mock-exam', attemptId });
  }, [refresh]);

  const handleMockAnswer = useCallback(async (optionId) => {
    const attempt = ((data && data.mockAttempts) || []).find((a) => a.attemptId === route.attemptId);
    if (!attempt || attempt.status !== 'in_progress') return;
    const question = getQuestion(attempt.questionIds[attempt.currentIndex]);
    const next = setMockAnswer(attempt, question.id, optionId);
    await repo.saveMockState(next);
    setData((prev) => ({ ...(prev || {}), mockAttempts: ((prev && prev.mockAttempts) || []).map((a) => (a.attemptId === next.attemptId ? next : a)) }));
  }, [data ? data.mockAttempts : [], route.attemptId]);

  const handleMockFlag = useCallback(async () => {
    const attempt = ((data && data.mockAttempts) || []).find((a) => a.attemptId === route.attemptId);
    if (!attempt || attempt.status !== 'in_progress') return;
    const question = getQuestion(attempt.questionIds[attempt.currentIndex]);
    const next = toggleMockFlag(attempt, question.id);
    await repo.saveMockState(next);
    setData((prev) => ({ ...(prev || {}), mockAttempts: ((prev && prev.mockAttempts) || []).map((a) => (a.attemptId === next.attemptId ? next : a)) }));
  }, [data ? data.mockAttempts : [], route.attemptId]);

  const handleMockNav = useCallback(async (index) => {
    const attempt = ((data && data.mockAttempts) || []).find((a) => a.attemptId === route.attemptId);
    if (!attempt) return;
    const bounded = Math.max(0, Math.min(index, attempt.questionIds.length - 1));
    const next = { ...attempt, currentIndex: bounded };
    await repo.saveMockState(next);
    setData((prev) => ({ ...(prev || {}), mockAttempts: ((prev && prev.mockAttempts) || []).map((a) => (a.attemptId === next.attemptId ? next : a)) }));
  }, [data ? data.mockAttempts : [], route.attemptId]);

  const handleMockPrev = useCallback(() => {
    const attempt = ((data && data.mockAttempts) || []).find((a) => a.attemptId === route.attemptId);
    if (attempt && attempt.currentIndex > 0) handleMockNav(attempt.currentIndex - 1);
  }, [data ? data.mockAttempts : [], route.attemptId, handleMockNav]);

  const handleMockNext = useCallback(() => {
    const attempt = ((data && data.mockAttempts) || []).find((a) => a.attemptId === route.attemptId);
    if (attempt && attempt.currentIndex < attempt.questionIds.length - 1) handleMockNav(attempt.currentIndex + 1);
  }, [data ? data.mockAttempts : [], route.attemptId, handleMockNav]);

  const goMockResult = useCallback(async (attemptId) => {
    await refresh();
    setRoute({ name: 'mock-result', attemptId });
  }, [refresh]);

  const handleMockSubmit = useCallback(async () => {
    const completed = await repo.submitMockAttempt(route.attemptId);
    if (completed) goMockResult(completed.attemptId);
  }, [route.attemptId, goMockResult]);

  const handleMockAutoSubmit = useCallback(() => {
    handleMockSubmit();
  }, [handleMockSubmit]);

  const handleMockQuit = useCallback(() => {
    setTab('Denemeler');
    setRoute({ name: 'mock-list' });
    refresh();
  }, [refresh]);

  const counts = useMemo(() => {
    const subject = {};
    const topic = {};
    for (const q of pool) {
      subject[q.subjectId] = (subject[q.subjectId] || 0) + 1;
      topic[q.topicId] = (topic[q.topicId] || 0) + 1;
    }
    return { subject, topic, mixed: pool.length };
  }, [pool]);

  if (!data) {
    return <View style={styles.safe}><StatusBar barStyle="dark-content" /></View>;
  }

  const wrongIds = getWrongQuestionIds(data.attempts);
  const favoritesPool = data.favorites.filter((id) => pool.some((q) => q.id === id));
  const activeSession = data.activeSession && canResume(data.activeSession) ? data.activeSession : null;
  const mockAttempts = data.mockAttempts || [];
  const dueIds = repo.getDueQuestionIds({ questions: activeQuestions, attempts: data.attempts, reviews: data.reviews || [] });
  const bundleMocks = getMockDefinitions().map((m) => ({ ...m, packageId: null }));
  const activeMocks = [...bundleMocks, ...repo.getActiveMocks(installedPackages)];
  const showTabBar = route.name === 'home' || route.name === 'mock-list' || route.name === 'progress' || route.name === 'settings';

  let screen = null;
  switch (route.name) {
    case 'home':
      screen = (
        <HomeScreen
          data={{ ...data, pool }}
          onResume={() => setRoute({ name: 'quiz', session: activeSession })}
          onStartSubject={(subjectId) => setRoute({ name: 'setup', subjectId })}
          onStartMixed={() => setRoute({ name: 'setup', preset: { mode: 'mixed', title: 'KarÄ±ÅŸÄ±k Test', emptyBody: 'Soru havuzunda henÃ¼z soru yok. Ä°Ã§erik eklenince karÄ±ÅŸÄ±k test baÅŸlatabilirsin.' } })}
          onStartWrong={() => setRoute({ name: 'setup', preset: { mode: 'wrong', title: 'YanlÄ±ÅŸlarÄ±m', emptyBody: 'HenÃ¼z yanlÄ±ÅŸ cevaplanmÄ±ÅŸ soru yok.' } })}
          onStartFavorites={() => setRoute({ name: 'setup', preset: { mode: 'favorite', title: 'Favorilerim', emptyBody: 'HenÃ¼z favori soru yok.' } })}
          onCheckUpdate={checkForUpdate}
          onMocks={() => setRoute({ name: 'mock-list' })}
          onPackages={() => setRoute({ name: 'packages' })}
          onSearch={() => setRoute({ name: 'search' })}
        />
      );
      break;
    case 'packages':
      screen = (
        <PackageCatalogScreen
          manifest={catalog.manifest}
          manifestError={catalog.error}
          installed={installedPackages}
          appVersion={APP_VERSION}
          downloadingId={downloadingId}
          onInstall={handleInstallPackage}
          onRefresh={handleRefreshManifest}
          onBack={goHome}
        />
      );
      break;
    case 'search':
      screen = (
        <SearchScreen
          questions={activeQuestions.filter((q) => q.status !== 'archived')}
          subjects={CURRICULUM.subjects}
          wrongIds={wrongIds}
          favoriteIds={data.favorites}
          dueIds={dueIds}
          onSolve={handleSolveOne}
          onBack={goHome}
        />
      );
      break;
    case 'mock-list':
      screen = (
        <MockListScreen
          mocks={activeMocks}
          attempts={mockAttempts}
          onOpen={(mockId) => setRoute({ name: 'mock-detail', mockId })}
          onResume={handleResumeMock}
          onBack={goHome}
        />
      );
      break;
    case 'mock-detail': {
      const mock = getMockDefinition(route.mockId) || activeMocks.find((m) => m.id === route.mockId) || null;
      if (!mock) {
        screen = <MockListScreen mocks={activeMocks} attempts={mockAttempts} onOpen={(id) => setRoute({ name: 'mock-detail', mockId: id })} onResume={handleResumeMock} onBack={goHome} />;
        break;
      }
      const questions = getMockQuestions(mock);
      const subjectCounts = {};
      for (const q of questions) {
        const subj = getSubject(q.subjectId);
        const key = q.subjectId;
        if (!subjectCounts[key]) subjectCounts[key] = { id: key, name: subj ? subj.name : key, count: 0 };
        subjectCounts[key].count += 1;
      }
      screen = (
        <MockDetailScreen
          mock={mock}
          questions={questions}
          subjectCounts={Object.values(subjectCounts)}
          onStart={() => handleStartMock(mock.id)}
          onBack={() => setRoute({ name: 'mock-list' })}
        />
      );
      break;
    }
    case 'mock-exam': {
      const attempt = mockAttempts.find((a) => a.attemptId === route.attemptId);
      if (!attempt || attempt.status === 'completed') {
        if (attempt && attempt.status === 'completed') setRoute({ name: 'mock-result', attemptId: attempt.attemptId });
        screen = <MockListScreen mocks={activeMocks} attempts={mockAttempts} onOpen={(id) => setRoute({ name: 'mock-detail', mockId: id })} onResume={handleResumeMock} onBack={goHome} />;
        break;
      }
      const question = getQuestion(attempt.questionIds[attempt.currentIndex]);
      const subject = getSubject(question.subjectId);
      const topic = getTopic(question.subjectId, question.topicId);
      screen = (
        <MockExamScreen
          key={`${attempt.attemptId}:${attempt.currentIndex}`}
          attempt={attempt}
          question={question}
          subjectName={subject ? subject.name : question.subjectId}
          topicName={topic ? topic.name : question.topicId}
          totalCount={attempt.questionIds.length}
          onSelect={handleMockAnswer}
          onPrev={handleMockPrev}
          onNext={handleMockNext}
          onGoTo={handleMockNav}
          onToggleFlag={handleMockFlag}
          onFinish={handleMockSubmit}
          onAutoSubmit={handleMockAutoSubmit}
          onQuit={handleMockQuit}
          scratchpadEnabled={!!(data.settings && data.settings.scratchpadEnabled)}
        />
      );
      break;
    }
    case 'mock-result': {
      const attempt = mockAttempts.find((a) => a.attemptId === route.attemptId);
      if (!attempt || attempt.status !== 'completed') {
        screen = <MockListScreen mocks={activeMocks} attempts={mockAttempts} onOpen={(id) => setRoute({ name: 'mock-detail', mockId: id })} onResume={handleResumeMock} onBack={goHome} />;
        break;
      }
      const mock = getMockDefinition(attempt.mockId) || activeMocks.find((m) => m.id === attempt.mockId) || null;
      screen = (
        <MockResultScreen
          mock={mock || { id: attempt.mockId, title: attempt.mockId, sequence: '?' }}
          attempt={attempt}
          result={repo.computeMockResult(attempt)}
          onReviewWrong={() => setRoute({ name: 'mock-review', attemptId: attempt.attemptId, kind: 'wrong' })}
          onReviewBlank={() => setRoute({ name: 'mock-review', attemptId: attempt.attemptId, kind: 'blank' })}
          onRetry={() => handleStartMock(attempt.mockId)}
          onBack={() => setRoute({ name: 'mock-list' })}
        />
      );
      break;
    }
    case 'mock-review': {
      const attempt = mockAttempts.find((a) => a.attemptId === route.attemptId);
      if (!attempt) {
        screen = <MockListScreen mocks={activeMocks} attempts={mockAttempts} onOpen={(id) => setRoute({ name: 'mock-detail', mockId: id })} onResume={handleResumeMock} onBack={goHome} />;
        break;
      }
      const kind = route.kind;
      const items = attempt.questionIds
        .filter((qid) => {
          const selected = attempt.answers[qid];
          const q = getQuestion(qid);
          if (!q) return false;
          if (kind === 'wrong') return selected != null && selected !== q.correctOptionId;
          if (kind === 'blank') return selected == null;
          return false;
        })
        .map((qid) => ({ question: getQuestion(qid), selectedOptionId: attempt.answers[qid] }));
      screen = (
        <MockReviewScreen
          items={items}
          onBack={() => setRoute({ name: 'mock-result', attemptId: attempt.attemptId })}
        />
      );
      break;
    }
    case 'setup': {
      const preset = route.preset || null;
      const subject = route.subjectId ? getSubject(route.subjectId) : null;
      const currentCount = preset
        ? preset.mode === 'wrong' ? wrongIds.length : preset.mode === 'favorite' ? favoritesPool.length : counts.mixed
        : subject ? counts.subject[subject.id] || 0 : 0;
      screen = (
        <TestSetupScreen
          preset={preset}
          subjectId={route.subjectId || null}
          topics={subject ? subject.topics : []}
          availableCounts={{ current: currentCount, byTopic: counts.topic }}
          onStart={handleStart}
          onBack={goHome}
        />
      );
      break;
    }
    case 'quiz': {
      const session = route.session;
      const question = getQuestion(session.questionIds[session.currentIndex]);
      const subject = getSubject(question.subjectId);
      const topic = getTopic(question.subjectId, question.topicId);
      screen = (
        <QuizScreen
          key={`${session.sessionId}:${session.currentIndex}`}
          session={session}
          question={question}
          subjectName={subject ? subject.name : question.subjectId}
          topicName={topic ? topic.name : question.topicId}
          totalCount={session.questionIds.length}
          isFavorite={data.favorites.includes(question.id)}
          onToggleFavorite={() => handleToggleFavorite(question.id)}
          onNext={handleAnswer}
          onQuit={handleQuit}
          scratchpadEnabled={!!(data.settings && data.settings.scratchpadEnabled)}
        />
      );
      break;
    }
    case 'result': {
      const session = route.session;
      screen = (
        <ResultScreen
          session={session}
          attempts={data.attempts.filter((a) => a.sessionId === session.sessionId)}
          questionMap={repo.getQuestionMap()}
          onReview={() => setRoute({ name: 'review', session })}
          onRetry={() => handleRetry(session)}
          onHome={goHome}
        />
      );
      break;
    }
    case 'review': {
      const session = route.session;
      screen = (
        <ReviewScreen
          session={session}
          attempts={data.attempts.filter((a) => a.sessionId === session.sessionId)}
          questionMap={repo.getQuestionMap()}
          onBack={() => setRoute({ name: 'result', session })}
        />
      );
      break;
    }
    case 'wrong':
      screen = (
        <WrongScreen
          items={wrongIds.map((id) => ({ question: getQuestion(id), attempt: getLastAttempt(data.attempts, id) })).filter((x) => x.question)}
          onSolveOne={handleSolveOne}
          onSolveAll={handleSolveWrong}
          onBack={goHome}
        />
      );
      break;
    case 'favorites':
      screen = (
        <FavoritesScreen
          items={favoritesPool.map((id) => getQuestion(id)).filter(Boolean)}
          onRemove={handleToggleFavorite}
          onStart={handleFavoriteQuiz}
          onBack={goHome}
        />
      );
      break;
    case 'progress':
      screen = (
        <ProgressScreen
          stats={computeOverallStats({ attempts: data.attempts, questions: pool, favoriteIds: data.favorites })}
          todayCount={getTodayCount(data.attempts)}
          dailyGoal={data.settings.dailyGoal}
          todayMinutes={getTodayMinutes(data.attempts)}
          dailyGoalMinutes={data.settings.dailyGoalMinutes || 0}
          streak={computeStreak(data.attempts)}
          lastStudyDay={lastStudyDay(data.attempts)}
          last7={last7Days(data.attempts)}
          mockProgress={computeMockProgress(mockAttempts)}
          mockSubjectStats={sumMockSubjectStats(mockAttempts, getAllQuestions(), EXAM)}
          onMocks={() => setRoute({ name: 'mock-list' })}
          onBack={goHome}
        />
      );
      break;
    case 'settings':
      screen = (
        <SettingsScreen
          dailyGoal={data.settings.dailyGoal}
          dailyGoalMinutes={data.settings.dailyGoalMinutes || 0}
          onChangeGoal={handleChangeGoal}
          onChangeGoalMinutes={handleChangeGoalMinutes}
          appVersion={APP_VERSION}
          contentVersion={QUESTION_CONTENT_VERSION}
          account={account}
          onAccount={() => setRoute({ name: 'account' })}
          onBack={goHome}
          scratchpadEnabled={!!(data.settings && data.settings.scratchpadEnabled)}
          onChangeScratchpad={handleChangeScratchpad}
          onClearSketches={handleClearSketches}
        />
      );
      break;
    case 'account':
      screen = (
        <AccountScreen
          account={account || { status: 'guest' }}
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
          onSignOut={handleSignOut}
          onDeleteAccount={handleDeleteAccount}
          onSyncNow={handleSyncNow}
          onTransfer={handleTransfer}
          onExport={handleExport}
          onBack={goHome}
        />
      );
      break;
    default:
      screen = (
        <HomeScreen
          data={{ ...data, pool }}
          onResume={() => setRoute({ name: 'quiz', session: activeSession })}
          onStartSubject={(subjectId) => setRoute({ name: 'setup', subjectId })}
          onStartMixed={() => setRoute({ name: 'setup', preset: { mode: 'mixed', title: 'KarÄ±ÅŸÄ±k Test', emptyBody: 'Soru havuzunda henÃ¼z soru yok.' } })}
          onStartWrong={() => setRoute({ name: 'setup', preset: { mode: 'wrong', title: 'YanlÄ±ÅŸlarÄ±m', emptyBody: 'HenÃ¼z yanlÄ±ÅŸ cevaplanmÄ±ÅŸ soru yok.' } })}
          onStartFavorites={() => setRoute({ name: 'setup', preset: { mode: 'favorite', title: 'Favorilerim', emptyBody: 'HenÃ¼z favori soru yok.' } })}
          onCheckUpdate={checkForUpdate}
          onMocks={() => setRoute({ name: 'mock-list' })}
          onPackages={() => setRoute({ name: 'packages' })}
          onSearch={() => setRoute({ name: 'search' })}
        />
      );
  }

  return (
    <View style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      {screen}
      {showTabBar && <BottomBar active={tab} onChange={handleTab} />}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F6F1' },
});
