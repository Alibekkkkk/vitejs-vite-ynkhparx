import test from 'node:test';
import assert from 'node:assert/strict';
import {
  audioResumeSeconds, createMockState, getBreakSeconds, getFullMockPlan, isFullMock, restoreMockState,
  sectionDeadlineMs, stateAfterBreak, stateAfterSection, totalMockSeconds,
} from '../src/ieltsFullMock.ts';

const mock = (extra: Record<string, unknown> = {}) => ({
  id: 't1',
  questions: [
    { id: 'w1', section: 'writing' }, { id: 'l1', section: 'listening' }, { id: 'r1', section: 'reading' }, { id: 'l2', section: 'listening' },
  ],
  sections: { fullMock: { enabled: true, ...extra } },
});

test('the plan is always Listening, Reading, Writing and skips empty sections', () => {
  const plan = getFullMockPlan(mock());
  assert.deepEqual(plan.map(section => section.key), ['listening', 'reading', 'writing']);
  assert.deepEqual(plan[0].questions.map(question => question.id), ['l1', 'l2']);
  assert.equal(getFullMockPlan({ ...mock(), questions: [{ id: 'r', section: 'reading' }] }).length, 1);
});

test('Speaking comes last and a mock can leave out Listening', () => {
  const plan = getFullMockPlan({ questions: [{ id: 's', section: 'speaking' }, { id: 'w', section: 'writing' }, { id: 'r', section: 'reading' }], sections: { fullMock: { enabled: true } } });
  assert.deepEqual(plan.map(section => section.key), ['reading', 'writing', 'speaking']);
  assert.equal(plan[2].durationSeconds, 900);
});

test('only an enabled full mock with questions counts', () => {
  assert.equal(isFullMock(mock()), true);
  assert.equal(isFullMock({ ...mock(), sections: {} }), false);
  assert.equal(isFullMock({ ...mock(), sections: { fullMock: { enabled: true } }, questions: [] }), false);
});

test('durations and the break can be set, with sensible defaults', () => {
  assert.equal(getBreakSeconds(mock()), 120);
  assert.equal(getBreakSeconds(mock({ breakSeconds: 0 })), 0);
  assert.equal(getFullMockPlan(mock({ durations: { reading: 3000 } }))[1].durationSeconds, 3000);
  assert.equal(totalMockSeconds(mock()), 2400 + 3600 + 3600 + 240);
});

test('the Listening deadline moves earlier when the recording ends', () => {
  const plan = getFullMockPlan(mock());
  const state = { ...createMockState('t1', 1000), phase: 'section' as const, phaseStartedAtMs: 1000 };
  assert.equal(sectionDeadlineMs(state, plan[0]), 1000 + 2400 * 1000);
  assert.equal(sectionDeadlineMs({ ...state, listeningDeadlineMs: 500000 }, plan[0]), 500000);
  assert.equal(sectionDeadlineMs({ ...state, listeningDeadlineMs: 500000 }, plan[1]), 1000 + 3600 * 1000);
});

test('sections lead to a break, then the next section, then done', () => {
  const plan = getFullMockPlan(mock());
  let state = { ...createMockState('t1', 0), phase: 'section' as const };
  state = stateAfterSection(state, plan, 10, { l1: 'a' });
  assert.equal(state.phase, 'break');
  state = stateAfterBreak(state, 20);
  assert.equal(state.phase, 'section');
  assert.equal(state.index, 1);
  assert.equal(state.phaseStartedAtMs, 20);
  state = stateAfterSection(state, plan, 30, { r1: 'b' });
  state = stateAfterBreak(state, 40);
  state = stateAfterSection(state, plan, 50, { w1: 'c' });
  assert.equal(state.phase, 'done');
  assert.deepEqual(state.answers, { l1: 'a', r1: 'b', w1: 'c' });
});

test('a saved state is restored only for the same test and a valid section', () => {
  const state = createMockState('t1', 5);
  assert.equal(restoreMockState(JSON.stringify(state), 't2', 3), null);
  assert.equal(restoreMockState(JSON.stringify({ ...state, index: 7 }), 't1', 3), null);
  assert.equal(restoreMockState('not json', 't1', 3), null);
  assert.equal(restoreMockState(JSON.stringify(state), 't1', 3)?.attemptId, state.attemptId);
});

test('after a reload the recording rejoins at the right second, or is over', () => {
  const state = { ...createMockState('t1', 0), audioStartedAtMs: 1000 };
  assert.equal(audioResumeSeconds(state, 61000, 1800), 60);
  assert.equal(audioResumeSeconds(state, 1000 + 1800 * 1000, 1800), null);
  assert.equal(audioResumeSeconds({ ...state, audioStartedAtMs: null }, 99999, 1800), 0);
});
