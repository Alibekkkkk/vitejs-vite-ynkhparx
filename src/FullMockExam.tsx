import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  audioResumeSeconds, createMockState, getBreakSeconds, getFullMockPlan, getListeningReviewSeconds, getMockListeningAudio,
  restoreMockState, sectionDeadlineMs, stateAfterBreak, stateAfterSection, secondsLeft, type MockState,
} from './ieltsFullMock';

const clock = (totalSeconds: number) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

type SectionExtras = {
  onComplete: (payload: any) => Promise<void>;
  sectionDeadlineMs: number;
  topSlot: ReactNode;
};

type Props = {
  test: any;
  userId: string;
  onComplete: (payload: any) => Promise<void>;
  renderSection: (subTest: any, extras: SectionExtras) => ReactNode;
};

const itemCount = (section: { key: string; questions: unknown[] }) => `${section.questions.length} ${section.key === 'writing' ? 'tasks' : section.key === 'speaking' ? 'prompts' : 'questions'}`;

const Card = ({ children }: { children: ReactNode }) => (
  <section className="mx-auto max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-8 text-left shadow-sm dark:border-slate-700 dark:bg-slate-800">{children}</section>
);

/** Plays the one Listening recording once, with no pause or seek, and rejoins it after a page reload. */
function ListeningRecording({ url, state, reviewSeconds, onStarted, onEnded }: {
  url: string;
  state: MockState;
  reviewSeconds: number;
  onStarted: (atMs: number) => void;
  onEnded: (atMs: number) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState(0);
  const [needsTap, setNeedsTap] = useState(false);
  const [failed, setFailed] = useState(false);
  const [finished, setFinished] = useState(state.listeningDeadlineMs != null);
  const [volume, setVolume] = useState(1);
  const startedRef = useRef(state.audioStartedAtMs);
  const finishedRef = useRef(finished);

  const begin = async () => {
    const audio = audioRef.current;
    if (!audio || finishedRef.current) return;
    const resumeAt = audioResumeSeconds({ ...state, audioStartedAtMs: startedRef.current }, Date.now(), audio.duration || Infinity);
    if (resumeAt == null) {
      finishedRef.current = true;
      setFinished(true);
      onEnded(Date.now());
      return;
    }
    try {
      if (resumeAt > 0) audio.currentTime = resumeAt;
      await audio.play();
      setNeedsTap(false);
      if (startedRef.current == null) {
        startedRef.current = Date.now();
        onStarted(startedRef.current);
      }
    } catch {
      setNeedsTap(true);
    }
  };

  return (
    <div className="mb-5 space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-800 dark:bg-blue-900/20" aria-live="polite">
      <audio
        ref={audioRef}
        src={url}
        preload="auto"
        onLoadedMetadata={event => { setLength(event.currentTarget.duration || 0); void begin(); }}
        onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
        onEnded={() => { finishedRef.current = true; setFinished(true); onEnded(Date.now()); }}
        onPause={event => { if (!finishedRef.current && !event.currentTarget.ended) void event.currentTarget.play().catch(() => setNeedsTap(true)); }}
        onError={() => setFailed(true)}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold text-blue-900 dark:text-blue-100">
          {failed ? 'The recording could not be loaded.' : finished ? 'The recording has finished.' : needsTap ? 'Press the button to continue the recording.' : 'The recording is playing. It plays once and cannot be paused.'}
        </p>
        <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200">Volume
          <input type="range" min="0" max="1" step="0.05" value={volume} onChange={event => { const next = Number(event.target.value); setVolume(next); if (audioRef.current) audioRef.current.volume = next; }} />
        </label>
      </div>
      {!failed && length > 0 && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-blue-200 dark:bg-blue-900"><div className="h-full bg-blue-600" style={{ width: `${Math.min(100, (position / length) * 100)}%` }} /></div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{clock(position)} / {clock(length)}</p>
        </div>
      )}
      {finished && !failed && <p className="text-slate-700 dark:text-slate-200">You now have {Math.round(reviewSeconds / 60)} minutes to check your answers. The section closes automatically.</p>}
      {(needsTap || failed) && (
        <button type="button" onClick={() => { setFailed(false); audioRef.current?.load(); void begin(); }} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white">
          {failed ? 'Try loading the recording again' : 'Continue the recording'}
        </button>
      )}
    </div>
  );
}

export default function FullMockExam({ test, userId, onComplete, renderSection }: Props) {
  const plan = useMemo(() => getFullMockPlan(test), [test]);
  const breakSeconds = getBreakSeconds(test);
  const reviewSeconds = getListeningReviewSeconds(test);
  const audio = getMockListeningAudio(test);
  const storageKey = `examMock:${userId}:${test?.id}`;
  const subId = (index: number) => `${test.id}__${plan[index]?.key}`;
  const subAttemptKey = (index: number) => `examAttempt:${userId}:${subId(index)}`;

  const [state, setState] = useState<MockState>(() => {
    try {
      const restored = restoreMockState(localStorage.getItem(storageKey), String(test?.id), plan.length);
      if (restored && restored.phase !== 'done') return restored;
    } catch (error) {
      console.warn('Could not restore the full mock exam:', error);
    }
    return createMockState(String(test?.id), Date.now());
  });
  const [now, setNow] = useState(Date.now());
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (error) { console.warn('Could not save the full mock exam:', error); }
  }, [state, storageKey]);

  useEffect(() => {
    if (state.phase !== 'break') return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [state.phase]);

  const section = plan[state.index];
  const breakLeft = secondsLeft(state.phaseStartedAtMs + breakSeconds * 1000, now);

  useEffect(() => {
    if (state.phase === 'break' && breakLeft <= 0) setState(previous => previous.phase === 'break' ? stateAfterBreak(previous, Date.now()) : previous);
  }, [state.phase, breakLeft]);

  // A reload after a section's time ran out: its answers are still in the browser, so close the section without reopening it.
  useEffect(() => {
    if (state.phase !== 'section' || !section) return;
    if (secondsLeft(sectionDeadlineMs(state, section), Date.now()) > 0) return;
    let saved: Record<string, unknown> = {};
    try { saved = JSON.parse(localStorage.getItem(subAttemptKey(state.index)) || '{}').answers || {}; } catch { saved = {}; }
    void finishSection({ answers: saved, isAutoSubmitted: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearSectionAttempts = () => {
    try { plan.forEach((_, index) => localStorage.removeItem(subAttemptKey(index))); } catch { /* storage may be unavailable */ }
  };

  const finishSection = async (payload: any) => {
    const current = stateRef.current;
    const answers = { ...current.answers, ...payload?.answers };
    if (current.index >= plan.length - 1) {
      await onComplete({ ...payload, attemptId: current.attemptId, startedAtMs: current.startedAtMs, answers });
      try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
      clearSectionAttempts();
      return;
    }
    setState(stateAfterSection(current, plan, Date.now(), payload?.answers || {}));
    setNow(Date.now());
  };

  const start = () => {
    clearSectionAttempts();
    setState(previous => ({ ...previous, phase: 'section', phaseStartedAtMs: Date.now(), audioStartedAtMs: null, listeningDeadlineMs: null }));
  };

  if (!plan.length) return <Card><h2 className="text-xl font-bold">No questions available</h2></Card>;

  if (state.phase === 'intro') {
    const listeningNeedsAudio = plan[0].key === 'listening' && !audio.url;
    return (
      <Card>
        <p className="text-sm font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">Full mock exam</p>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">{test.title}</h2>
        <p className="text-slate-600 dark:text-slate-300">You will take the sections one after another, in this order. Each section has its own timer, and you cannot go back to a section once it has finished.</p>
        <ol className="space-y-2">
          {plan.map((item, index) => (
            <li key={item.key} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <span className="font-semibold text-slate-800 dark:text-white">{index + 1}. {item.title}</span>
              <span className="ml-2 text-sm text-slate-600 dark:text-slate-300">{itemCount(item)}, {item.key === 'listening' ? 'about 30 minutes of recording plus time to check your answers' : `${Math.round(item.durationSeconds / 60)} minutes`}</span>
            </li>
          ))}
        </ol>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          <li>Between sections there is a short pause of {Math.round(breakSeconds / 60) || 0} minutes. You can start the next section early.</li>
          {plan[0].key === 'listening' && <li>The Listening recording plays once. It cannot be paused or replayed. Use headphones and set the volume before you start.</li>}
          {plan.some(item => item.key === 'speaking') && <li>Speaking: say your answers aloud to your teacher. The website does not record you; the boxes are for short notes.</li>}
          <li>Do not close or refresh the page. If the page reloads, you rejoin the same section and the clock keeps running.</li>
        </ul>
        {listeningNeedsAudio && <p className="text-sm text-red-700 dark:text-red-300" role="alert">The Listening recording has not been added yet. Ask your teacher.</p>}
        <button type="button" onClick={start} disabled={listeningNeedsAudio} className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50">Start {plan[0].title}</button>
      </Card>
    );
  }

  if (state.phase === 'break') {
    const next = plan[state.index + 1];
    return (
      <Card>
        <p className="text-sm font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">Short pause</p>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">{plan[state.index].title} is finished</h2>
        <p className="text-slate-600 dark:text-slate-300">Your answers are saved. Next: <strong>{next?.title}</strong> ({next ? itemCount(next) : ''}, {Math.round((next?.durationSeconds || 0) / 60)} minutes). It starts automatically when the pause ends.</p>
        <p className="text-4xl font-bold tabular-nums text-slate-800 dark:text-white" role="timer" aria-label={`Pause time left ${clock(breakLeft)}`}>{clock(breakLeft)}</p>
        <button type="button" onClick={() => setState(previous => stateAfterBreak(previous, Date.now()))} className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white">Start {next?.title} now</button>
      </Card>
    );
  }

  if (state.phase === 'done' || !section) return <Card><h2 className="text-xl font-bold">Submitting your answers…</h2></Card>;

  const subTest = {
    ...test,
    id: subId(state.index),
    title: `${test.title} — ${section.title}`,
    durationSeconds: section.durationSeconds,
    questions: section.questions,
    practiceSourceTestId: test.id,
  };
  const topSlot = section.key === 'listening' && audio.url
    ? <ListeningRecording
        key={state.attemptId}
        url={audio.url}
        state={state}
        reviewSeconds={reviewSeconds}
        onStarted={atMs => setState(previous => ({ ...previous, audioStartedAtMs: atMs }))}
        onEnded={atMs => setState(previous => previous.listeningDeadlineMs != null ? previous : { ...previous, listeningDeadlineMs: atMs + reviewSeconds * 1000 })}
      />
    : section.key === 'speaking'
      ? <p className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-100">Speaking: say your answer aloud to your teacher. Nothing is recorded. You can type short notes in the box.</p>
      : null;
  return <>{renderSection(subTest, { onComplete: finishSection, sectionDeadlineMs: sectionDeadlineMs(state, section), topSlot })}</>;
}
