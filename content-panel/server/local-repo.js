// Cep Ders — İçerik Yönetim Paneli yerel mod deposu.
// JSON dosyası üzerinde kalıcı, sıralı ve deterministik. Aynı API imzası
// Supabase adaptörü (supabase-repo.js) tarafından da sağlanır; rotalar hangi
// depoyu aldığını bilmeden çalışır.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';

function emptyDb() {
  return {
    schemaVersion: 1,
    users: [],
    sessions: [],
    questions: [],
    mocks: [],
    exams: [],
    curriculum: { examId: null, sections: [], subjects: [] },
    currentInfo: [],
    packs: [],
    reviews: [],
    bugReports: [],
    auditLog: [],
    counters: {},
  };
}

export function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, s, 32).toString('hex');
  return { salt: s, hash };
}

export function verifyPassword(password, salt, expected) {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expected, 'hex'));
}

export class LocalRepo {
  constructor({ dataDir = config.paths.dataDir, dbFile = config.paths.dbFile } = {}) {
    this.dataDir = dataDir;
    this.dbFile = dbFile;
    this.db = emptyDb();
  }

  load() {
    if (fs.existsSync(this.dbFile)) {
      this.db = { ...emptyDb(), ...JSON.parse(fs.readFileSync(this.dbFile, 'utf8')) };
    }
    this.ensureDirs();
    return this;
  }

  ensureDirs() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(config.paths.publishedDir, { recursive: true });
    fs.mkdirSync(config.paths.bundlesDir, { recursive: true });
  }

  save() {
    this.ensureDirs();
    const tmp = `${this.dbFile}.tmp`;
    const raw = JSON.stringify(this.db, null, 2);
    try {
      fs.writeFileSync(tmp, raw, 'utf8');
      fs.renameSync(tmp, this.dbFile);
    } catch {
      // Windows üzerinde geçici dosya kilidi (EPERM) olabilir; doğrudan yaz.
      fs.writeFileSync(this.dbFile, raw, 'utf8');
    }
  }

  reset() {
    this.db = emptyDb();
    this.save();
    return this;
  }

  nextId(key) {
    const n = (this.db.counters[key] || 0) + 1;
    this.db.counters[key] = n;
    return n;
  }

  nextQid(subjectPrefix) {
    return `q-kpss-${subjectPrefix}-${String(this.nextId('questionSeq')).padStart(4, '0')}`;
  }

  // ---------------- Kullanıcılar / oturumlar ----------------

  getUsers() {
    return this.db.users.map((u) => ({ ...u, passwordHash: undefined, salt: undefined }));
  }

  findUserByEmail(email) {
    return this.db.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
  }

  createUser({ email, name, role, password }) {
    if (this.findUserByEmail(email)) return null;
    const { salt, hash } = hashPassword(password);
    const user = {
      id: `user-${this.nextId('userSeq')}`,
      email,
      name,
      role,
      salt,
      passwordHash: hash,
      createdAt: todayIso(),
    };
    this.db.users.push(user);
    this.save();
    const pub = { ...user };
    delete pub.salt;
    delete pub.passwordHash;
    return pub;
  }

  createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    this.db.sessions.push({ token, userId, createdAt: new Date().toISOString() });
    this.save();
    return token;
  }

  getUserByToken(token) {
    const session = this.db.sessions.find((s) => s.token === token);
    if (!session) return null;
    const user = this.db.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return user;
  }

  deleteSession(token) {
    this.db.sessions = this.db.sessions.filter((s) => s.token !== token);
    this.save();
  }

  // ---------------- Müfredat / sınav tanımları ----------------

  getCurriculum() {
    return this.db.curriculum;
  }

  setCurriculum(curriculum) {
    this.db.curriculum = curriculum;
    this.save();
  }

  getExams() {
    return this.db.exams;
  }

  getExam(id) {
    return this.db.exams.find((e) => e.id === id) || null;
  }

  upsertExam(exam) {
    const idx = this.db.exams.findIndex((e) => e.id === exam.id);
    if (idx >= 0) this.db.exams[idx] = exam;
    else this.db.exams.push(exam);
    this.save();
  }

  // ---------------- Sorular ----------------

  getQuestions(filter = {}) {
    let list = this.db.questions;
    if (filter.status) list = list.filter((q) => q.status === filter.status);
    if (filter.subjectId) list = list.filter((q) => q.subjectId === filter.subjectId);
    if (filter.reviewQueue) list = list.filter((q) => q.status === 'review');
    if (filter.q) {
      const needle = filter.q.toLowerCase();
      list = list.filter((q) => (q.prompt || '').toLowerCase().includes(needle));
    }
    return list.slice();
  }

  getQuestion(id) {
    return this.db.questions.find((q) => q.id === id) || null;
  }

  createQuestion(q) {
    this.db.questions.push(q);
    this.save();
    return q;
  }

  updateQuestion(id, patch) {
    const idx = this.db.questions.findIndex((q) => q.id === id);
    if (idx < 0) return null;
    this.db.questions[idx] = { ...this.db.questions[idx], ...patch };
    this.save();
    return this.db.questions[idx];
  }

  importQuestions(items) {
    const created = [];
    for (const item of items) {
      if (this.getQuestion(item.id)) continue;
      this.db.questions.push(item);
      created.push(item);
    }
    this.save();
    return created;
  }

  // ---------------- Güncel bilgiler ----------------

  getCurrentInfo(filter = {}) {
    let list = this.db.currentInfo;
    if (filter.currentStatus) list = list.filter((c) => c.currentStatus === filter.currentStatus);
    if (filter.period) list = list.filter((c) => c.period === filter.period);
    return list.slice();
  }

  getCurrentItem(id) {
    return this.db.currentInfo.find((c) => c.id === id) || null;
  }

  createCurrentInfo(c) {
    this.db.currentInfo.push(c);
    this.save();
    return c;
  }

  updateCurrentInfo(id, patch) {
    const idx = this.db.currentInfo.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    this.db.currentInfo[idx] = { ...this.db.currentInfo[idx], ...patch };
    this.save();
    return this.db.currentInfo[idx];
  }

  // ---------------- Denemeler ----------------

  getMocks(filter = {}) {
    let list = this.db.mocks;
    if (filter.status) list = list.filter((m) => m.status === filter.status);
    return list.slice();
  }

  getMock(id) {
    return this.db.mocks.find((m) => m.id === id) || null;
  }

  createMock(m) {
    this.db.mocks.push(m);
    this.save();
    return m;
  }

  updateMock(id, patch) {
    const idx = this.db.mocks.findIndex((m) => m.id === id);
    if (idx < 0) return null;
    this.db.mocks[idx] = { ...this.db.mocks[idx], ...patch };
    this.save();
    return this.db.mocks[idx];
  }

  // ---------------- Paketler / manifest ----------------

  getPacks() {
    return this.db.packs;
  }

  getPack(packageId) {
    return this.db.packs.find((p) => p.packageId === packageId) || null;
  }

  addPack(pack) {
    this.db.packs.push(pack);
    this.save();
    return pack;
  }

  updatePack(packageId, patch) {
    const idx = this.db.packs.findIndex((p) => p.packageId === packageId);
    if (idx < 0) return null;
    this.db.packs[idx] = { ...this.db.packs[idx], ...patch };
    this.save();
    return this.db.packs[idx];
  }

  getPublishedBundles() {
    if (!fs.existsSync(config.paths.publishedDir)) return [];
    return fs
      .readdirSync(config.paths.publishedDir)
      .filter((f) => f.endsWith('.json'))
      .sort();
  }

  // ---------------- İncelemeler / hata bildirimleri / denetim ----------------

  getReviews() {
    return this.db.reviews.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  addReview(review) {
    this.db.reviews.push(review);
    this.save();
    return review;
  }

  getBugReports(filter = {}) {
    let list = this.db.bugReports.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    if (filter.status) list = list.filter((b) => b.status === filter.status);
    return list;
  }

  createBugReport(b) {
    this.db.bugReports.push(b);
    this.save();
    return b;
  }

  updateBugReport(id, patch) {
    const idx = this.db.bugReports.findIndex((b) => b.id === id);
    if (idx < 0) return null;
    this.db.bugReports[idx] = { ...this.db.bugReports[idx], ...patch };
    this.save();
    return this.db.bugReports[idx];
  }

  getAuditLog() {
    return this.db.auditLog.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  addAuditEntry(entry) {
    this.db.auditLog.push({ ...entry, createdAt: new Date().toISOString() });
    this.save();
    return entry;
  }
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function nowIso() {
  return new Date().toISOString();
}
