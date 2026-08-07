export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'editor' | 'user';
}

export interface Question {
  id: string;
  version: number;
  examId: string;
  sectionId: string;
  subjectId: string;
  topicId: string;
  type: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags?: string[];
  source?: { institution: string; title?: string; url?: string | null; publishedAt?: string | null; accessedAt?: string | null } | null;
  status: string;
  factDate?: string;
  validFrom?: string;
  validUntil?: string | null;
  reviewBy?: string | null;
  currentStatus?: string;
  period?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Mock {
  id: string;
  examId: string;
  type: string;
  title: string;
  sequence: number;
  questionIds: string[];
  durationMinutes: number;
  blueprintVersion: string;
  contentVersion: string;
  difficultyProfile: { easy: number; medium: number; hard: number };
  status: string;
  publishedAt: string | null;
  updatedAt: string;
  integrity?: { ok: boolean; errors: string[] };
}

export type Exam = Mock & { integrity?: { ok: boolean; errors: string[] } };

export interface ExamDef {
  id: string;
  title: string;
  durationMinutes: number;
  totalQuestionCount: number;
  subjects: { id: string; sectionId: string; name: string; questionCount: number }[];
}

export type CurrentInfo = Question;

export interface Pack {
  packageId: string;
  version: string;
  packageType: string;
  examIds: string[];
  minimumAppVersion: string;
  questionCount: number;
  mockCount: number;
  currentInfoCount: number;
  packageUrl: string;
  checksum: string;
  period: string | null;
  releaseNotes: string | null;
  createdAt: string;
  updatedAt: string;
  status: string;
}

export interface BugReport {
  id: string;
  title: string;
  description: string;
  questionId: string | null;
  examId: string | null;
  appVersion: string | null;
  device: string | null;
  status: string;
  reporterEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id?: string;
  action: string;
  actorEmail: string | null;
  detail: string;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  questionId: string;
  action: string;
  comment: string | null;
  reviewerEmail: string;
  createdAt: string;
}
