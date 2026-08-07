// Faz 2 — uygulamanın kullandığı içerik API'si.
// Faz 1 JSON dosyalarını (Metro JSON import) yükler; saf mantık content.js'te yaşar.
import examDefinition from '../content/exams/kpss-ortaogretim.json';
import curriculumDefinition from '../content/curriculum/kpss-ortaogretim.json';
import sampleQuestions from '../content/questions/kpss-ortaogretim.samples.json';
import guncelFixtures from '../content/current/fixtures/guncel-bilgiler.sample.json';
import mockDefinitions from '../content/mocks/kpss-ortaogretim.mock-001.draft.json';
import {
  filterQuestions, shuffle, createSessionId, buildSession, buildSessionWithIds,
  checkAnswer, canResume, isCurrentInfoExpired, isFixture, currentInfoBadge,
  pureBuildQuestionPool, QUESTION_COUNTS, QUESTION_CONTENT_VERSION,
} from './content';

export {
  filterQuestions, shuffle, createSessionId, buildSession, buildSessionWithIds,
  checkAnswer, canResume, isCurrentInfoExpired, isFixture, currentInfoBadge,
  pureBuildQuestionPool, QUESTION_COUNTS, QUESTION_CONTENT_VERSION,
};

export const EXAM = examDefinition;
export const CURRICULUM = curriculumDefinition;

const ALL_QUESTIONS = [...sampleQuestions, ...guncelFixtures];
const ALL_MOCKS = [...mockDefinitions];

export function getAllQuestions() {
  return ALL_QUESTIONS;
}

// Aktif test havuzu: arşivlenmiş ve geçerliliği dolmuş güncel bilgiler dışındaki sorular.
export function buildQuestionPool() {
  return pureBuildQuestionPool(ALL_QUESTIONS);
}

export function getQuestion(questionId) {
  return ALL_QUESTIONS.find((q) => q.id === questionId) || null;
}

export function getSubject(subjectId) {
  return CURRICULUM.subjects.find((s) => s.id === subjectId) || null;
}

export function getTopic(subjectId, topicId) {
  const subject = getSubject(subjectId);
  if (!subject) return null;
  return subject.topics.find((t) => t.id === topicId) || null;
}

// Konu kimlikleri tüm ağaçta benzersizdir (Faz 1 doğrulaması); ders adı ekstralarla birlikte döner.
export function getTopicById(topicId) {
  for (const subject of CURRICULUM.subjects) {
    const topic = subject.topics.find((t) => t.id === topicId);
    if (topic) return { ...topic, subjectId: subject.id, subjectName: subject.name };
  }
  return null;
}

export function getSection(sectionId) {
  return CURRICULUM.sections.find((s) => s.id === sectionId) || null;
}

// Deneme tanımları content/mocks/ paketinden okunur (App.js içine hardcode edilmez).
export function getMockDefinitions() {
  return ALL_MOCKS.filter((m) => m.status !== 'archived');
}

export function getMockDefinition(mockId) {
  return ALL_MOCKS.find((m) => m.id === mockId) || null;
}

export function getMockQuestions(mock) {
  return mock.questionIds.map((id) => getQuestion(id)).filter(Boolean);
}
