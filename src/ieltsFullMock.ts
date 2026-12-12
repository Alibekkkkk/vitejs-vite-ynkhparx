// Pure helpers for the one-card IELTS full mock exam: Listening, then Reading, then Writing,
// each with its own timer and a short skippable pause between them.

export type MockSectionKey = 'listening' | 'reading' | 'writing' | 'speaking';

export type MockSection = {
  key: MockSectionKey;
  title: string;
  durationSeconds: number;
  questions: any[];
};

export type MockPhase = 'intro' | 'section' | 'break' | 'done';

export type MockState = {
  testId: string;
  attemptId: string;
  startedAtMs: number;
  phase: MockPhase;
  /** Index into the plan: the section being taken, or the section that just ended while on a break. */
  index: number;
  phaseStartedAtMs: number;
  /** Set when the Listening recording starts, so a page reload can rejoin the recording at the right second. */
  audioStartedAtMs: number | null;
  /** Wall-clock end of the Listening section once the recording has finished (recording end + review time). */
  listeningDeadlineMs: number | null;
  answers: Record<string, unknown>;
};

export const DEFAULT_BREAK_SECONDS = 120;
export const DEFAULT_LISTENING_REVIEW_SECONDS = 120;
const DEFAULT_DURATIONS: Record<MockSectionKey, number> = { listening: 40 * 60, reading: 60 * 60, writing: 60 * 60, speaking: 15 * 60 };
const TITLES: Record<MockSectionKey, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };
const ORDER: MockSectionKey[] = ['listening', 'reading', 'writing', 'speaking'];

export function isFullMock(test: any): boolean {
  return Boolean(test?.sections?.fullMock?.enabled) && getFullMockPlan(test).length > 0;
}

export function getFullMockPlan(test: any): MockSection[] {
  const config = test?.sections?.fullMock || {};
  const questions: any[] = Array.isArray(test?.questions) ? test.questions : [];
  return ORDER
    .map(key => {
      const own = questions.filter(question => question?.section === key);
      const configured = Number(config.durations?.[key]);
      return {
        key,
        title: TITLES[key],
        durationSeconds: Number.isFinite(configured) && configured > 0 ? Math.round(configured) : DEFAULT_DURATIONS[key],
        questions: own,
      };
    })
    .filter(section => section.questions.length > 0);
}

export function getBreakSeconds(test: any): number {
  const value = Number(test?.sections?.fullMock?.breakSeconds);
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : DEFAULT_BREAK_SECONDS;
}

export function getListeningReviewSeconds(test: any): number {
  const value = Number(test?.sections?.fullMock?.listeningReviewSeconds);
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : DEFAULT_LISTENING_REVIEW_SECONDS;
}

export function getMockListeningAudio(test: any): { url: string; verified: boolean } {
  const config = test?.sections?.fullMock || {};
  return { url: typeof config.listeningAudioUrl === 'string' ? config.listeningAudioUrl.trim() : '', verified: config.listeningAudioVerified === true };
}

export function totalMockSeconds(test: any): number {
  const plan = getFullMockPlan(test);
  const breaks = Math.max(0, plan.length - 1) * getBreakSeconds(test);
  return plan.reduce((sum, section) => sum + section.durationSeconds, 0) + breaks;
}

export function createMockState(testId: string, now: number, attemptId = `mock-${now}-${Math.random().toString(36).slice(2, 8)}`): MockState {
  return { testId, attemptId, startedAtMs: now, phase: 'intro', index: 0, phaseStartedAtMs: now, audioStartedAtMs: null, listeningDeadlineMs: null, answers: {} };
}

export function restoreMockState(raw: string | null, testId: string, planLength: number): MockState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || value.testId !== testId || typeof value.attemptId !== 'string') return null;
    if (!['intro', 'section', 'break', 'done'].includes(value.phase)) return null;
    const index = Number(value.index);
    if (!Number.isInteger(index) || index < 0 || index >= Math.max(1, planLength)) return null;
    return {
      testId,
      attemptId: value.attemptId,
      startedAtMs: Number(value.startedAtMs) || Date.now(),
      phase: value.phase,
      index,
      phaseStartedAtMs: Number(value.phaseStartedAtMs) || Date.now(),
      audioStartedAtMs: Number.isFinite(Number(value.audioStartedAtMs)) && value.audioStartedAtMs != null ? Number(value.audioStartedAtMs) : null,
      listeningDeadlineMs: Number.isFinite(Number(value.listeningDeadlineMs)) && value.listeningDeadlineMs != null ? Number(value.listeningDeadlineMs) : null,
      answers: value.answers && typeof value.answers === 'object' ? value.answers : {},
    };
  } catch {
    return null;
  }
}

/** Wall-clock end of a running section. The Listening deadline moves earlier once the recording finishes. */
export function sectionDeadlineMs(state: MockState, section: MockSection): number {
  const base = state.phaseStartedAtMs + section.durationSeconds * 1000;
  if (section.key === 'listening' && state.listeningDeadlineMs != null) return Math.min(base, state.listeningDeadlineMs);
  return base;
}

export function secondsLeft(untilMs: number, now: number): number {
  return Math.max(0, Math.ceil((untilMs - now) / 1000));
}

/** Where to seek the recording after a reload, or null when it has already finished. */
export function audioResumeSeconds(state: MockState, now: number, audioDurationSeconds: number): number | null {
  if (state.audioStartedAtMs == null) return 0;
  const elapsed = Math.max(0, (now - state.audioStartedAtMs) / 1000);
  return elapsed >= audioDurationSeconds - 0.5 ? null : elapsed;
}

/** What the exam should do on the next step after a section finishes. */
export function stateAfterSection(state: MockState, plan: MockSection[], now: number, answers: Record<string, unknown>): MockState {
  const merged = { ...state.answers, ...answers };
  if (state.index >= plan.length - 1) return { ...state, answers: merged, phase: 'done', phaseStartedAtMs: now };
  return { ...state, answers: merged, phase: 'break', phaseStartedAtMs: now };
}

export function stateAfterBreak(state: MockState, now: number): MockState {
  return { ...state, phase: 'section', index: state.index + 1, phaseStartedAtMs: now, audioStartedAtMs: null, listeningDeadlineMs: null };
}
