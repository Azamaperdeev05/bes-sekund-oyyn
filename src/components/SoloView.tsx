import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bolt,
  BookOpen,
  CheckCircle,
  Clock,
  Crown,
  Logout,
  Pause,
  Play,
  Refresh,
  SkipNext,
} from 'reicon-react';
import { QUESTIONS, ROUND_META } from '../data/questions';
import {
  celebrateAwardCeremony,
  celebratePointsEarned,
  triggerHaptic,
} from '../utils/celebration';
import { calculateOptionPoints } from '../utils/scoring';
import { studioSound } from '../utils/sound';
import { RulesOverlay } from './RulesOverlay';

interface SoloViewProps {
  onExit: () => void;
}

type SoloPhase = 'round_intro' | 'question' | 'reveal' | 'podium';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function SoloView({ onExit }: SoloViewProps) {
  const [flatIndex, setFlatIndex] = useState(0);
  const [phase, setPhase] = useState<SoloPhase>('round_intro');
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [correctTimeMs, setCorrectTimeMs] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [lastDelta, setLastDelta] = useState<{ delta: number; reason: string }>({
    delta: 0,
    reason: '',
  });
  const [remainingMs, setRemainingMs] = useState(0);
  const [phaseCountdownSec, setPhaseCountdownSec] = useState(8);
  const [paused, setPaused] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const questionStartMsRef = useRef<number>(Date.now());
  const celebratedRef = useRef<string>('');

  const currentQuestion = QUESTIONS[flatIndex] ?? QUESTIONS[0];
  const roundMeta = ROUND_META[currentQuestion.round];
  const totalQuestionMs = currentQuestion.durationSec * 1000;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progress =
    phase === 'question' ? Math.max(0, Math.min(1, remainingMs / totalQuestionMs)) : 0;

  useEffect(() => {
    setPaused(false);
    if (phase === 'round_intro') {
      setPhaseCountdownSec(8);
    } else if (phase === 'reveal') {
      setPhaseCountdownSec(currentQuestion.round === 1 ? 8 : 10);
    }
  }, [phase, flatIndex, currentQuestion.round]);

  useEffect(() => {
    if (phase !== 'round_intro' && phase !== 'reveal') return;
    if (paused) return;
    const timer = window.setInterval(() => {
      setPhaseCountdownSec((prev) => (prev <= 0 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, paused]);

  useEffect(() => {
    if (phase !== 'round_intro' || paused || phaseCountdownSec > 0) return;
    startCurrentQuestion();
  }, [phase, paused, phaseCountdownSec]);

  useEffect(() => {
    if (phase !== 'reveal' || paused || phaseCountdownSec > 0) return;
    goToNext();
  }, [phase, paused, phaseCountdownSec]);

  useEffect(() => {
    if (phase !== 'question') return;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - questionStartMsRef.current;
      const left = Math.max(0, totalQuestionMs - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        finishQuestion(null, totalQuestionMs);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, flatIndex, totalQuestionMs]);

  useEffect(() => {
    const key = `${phase}:${flatIndex}`;
    if (celebratedRef.current === key) return;
    if (phase === 'reveal' && lastDelta.delta > 0) {
      celebratedRef.current = key;
      celebratePointsEarned(currentQuestion.round === 3);
    } else if (phase === 'podium') {
      celebratedRef.current = key;
      const rank = correctCount >= 8 ? 1 : correctCount >= 5 ? 2 : 3;
      celebrateAwardCeremony(rank, correctCount >= 5);
    }
  }, [phase, flatIndex, lastDelta.delta, currentQuestion.round, correctCount]);

  function startCurrentQuestion() {
    setSelectedIndex(null);
    setLastDelta({ delta: 0, reason: '' });
    questionStartMsRef.current = Date.now();
    setRemainingMs(QUESTIONS[flatIndex].durationSec * 1000);
    setPhase('question');
  }

  function finishQuestion(pickedIndex: number | null, elapsedMs: number) {
    const q = QUESTIONS[flatIndex];
    const isCorrect = pickedIndex !== null && pickedIndex === q.correctIndex;
    const pts = calculateOptionPoints(q.round, isCorrect, elapsedMs, q.durationSec);

    setSelectedIndex(pickedIndex);
    if (isCorrect) {
      setScore((prev) => prev + pts.total);
      setCorrectCount((prev) => prev + 1);
      setCorrectTimeMs((prev) => prev + elapsedMs);
    }

    setLastDelta({
      delta: pts.total,
      reason: isCorrect
        ? `Дұрыс (+${pts.base}) · Жылдамдық (+${pts.speedBonus})`
        : pickedIndex !== null
        ? 'Қате нұсқа'
        : 'Уақыт үлгермеді',
    });
    setPhase('reveal');
  }

  function handleOptionPick(idx: number) {
    if (phase !== 'question' || selectedIndex !== null) return;
    const elapsed = Math.max(0, Date.now() - questionStartMsRef.current);
    studioSound.playSubmit();
    triggerHaptic(14);
    finishQuestion(idx, elapsed);
  }

  function goToNext() {
    const nextIdx = flatIndex + 1;
    if (nextIdx >= QUESTIONS.length) {
      setPhase('podium');
      return;
    }
    const prevRound = QUESTIONS[flatIndex].round;
    const nextRound = QUESTIONS[nextIdx].round;
    setFlatIndex(nextIdx);
    if (nextRound !== prevRound) {
      setPhase('round_intro');
    } else {
      setSelectedIndex(null);
      setLastDelta({ delta: 0, reason: '' });
      questionStartMsRef.current = Date.now();
      setRemainingMs(QUESTIONS[nextIdx].durationSec * 1000);
      setPhase('question');
    }
  }

  function handleRestart() {
    celebratedRef.current = '';
    setFlatIndex(0);
    setScore(0);
    setCorrectCount(0);
    setCorrectTimeMs(0);
    setSelectedIndex(null);
    setLastDelta({ delta: 0, reason: '' });
    setPhase('round_intro');
  }

  const avgCorrectSec =
    correctCount > 0 ? (correctTimeMs / correctCount / 1000).toFixed(1) : '0.0';
  const accuracyPct = Math.round((correctCount / QUESTIONS.length) * 100);

  return (
    <div className="min-h-[100dvh] bg-white text-[#0d0d0d] flex flex-col">
      <header className="sticky top-0 z-20 h-14 border-b border-[#e6e6e6] bg-white">
        <div className="max-w-xl mx-auto h-full px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#f4f4f4] border border-[#e6e6e6] flex items-center justify-center text-[#0d0d0d] shrink-0">
              <Bolt size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#0d0d0d] truncate leading-tight">
                Жеке тест режимі
              </div>
              <div className="text-[11px] text-[#676767] leading-tight">
                {phase === 'podium'
                  ? 'Қорытынды нәтиже'
                  : `${currentQuestion.round}-раунд · ${flatIndex + 1} / ${QUESTIONS.length}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-[#f4f4f4] px-3 py-1 font-mono-code text-xs font-semibold text-[#0d0d0d]">
              {score} ұпай
            </span>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="w-9 h-9 rounded-xl hover:bg-[#ececec] inline-flex items-center justify-center text-[#0d0d0d] transition-colors cursor-pointer"
              aria-label="Ойын ережесі"
              title="Ойын ережесі"
            >
              <BookOpen size={16} />
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-9 h-9 rounded-xl hover:bg-[#ececec] inline-flex items-center justify-center text-[#676767] hover:text-[#0d0d0d] transition-colors cursor-pointer"
              aria-label="Шығу"
            >
              <Logout size={16} />
            </button>
          </div>
        </div>
      </header>

      <main
        className={`flex-1 max-w-xl w-full mx-auto px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col ${
          phase === 'question' ? 'justify-start' : 'justify-center'
        }`}
      >
        {phase === 'round_intro' && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[#0d0d0d] text-white px-3 py-1 text-xs font-semibold">
                {currentQuestion.round}-раунд нұсқаулығы
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="rounded-full bg-white border border-[#d9d9d9] px-2.5 py-0.5 font-mono-code font-semibold text-[#0d0d0d]">
                  {roundMeta.durationSec} сек
                </span>
                <span className="rounded-full bg-[#e8f3fe] px-2.5 py-0.5 font-semibold text-[#0c274a]">
                  {roundMeta.optionCount} нұсқа
                </span>
                {roundMeta.multiplier > 1 && (
                  <span className="rounded-full bg-[#ab68ff]/15 px-2.5 py-0.5 font-semibold text-[#0d0d0d]">
                    x{roundMeta.multiplier}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[#0d0d0d]">{roundMeta.title}</h2>
              <p className="text-xs text-[#676767]">{roundMeta.syllabus}</p>
            </div>

            <div className="space-y-2.5">
              {roundMeta.howToPlay.map((step, idx) => (
                <div key={idx} className="rounded-xl bg-[#f4f4f4] p-3.5 flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0d0d0d] text-white text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <p className="text-xs text-[#0d0d0d] leading-relaxed">{step}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#e8f3fe] p-3.5 text-xs text-[#0c274a]">
              <span className="font-semibold">Ұпай: </span>
              {roundMeta.scoringRule}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6]">
              <button
                type="button"
                onClick={startCurrentQuestion}
                className="btn-primary w-full h-12 px-5 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play size={15} />
                <span>
                  Бастау {!paused ? `(${phaseCountdownSec} сек)` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="btn-secondary w-full h-10 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {paused ? <Play size={14} /> : <Pause size={14} />}
                <span>{paused ? 'Автоматты өтуді қосу' : 'Оқу үшін кідірту'}</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'question' && (
          <div className="space-y-4">
            <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                    {currentQuestion.round}-раунд · {currentQuestion.languagePair}
                  </span>
                  {currentQuestion.round === 3 && (
                    <span className="rounded-full bg-[#ab68ff]/15 px-2.5 py-1 text-xs font-semibold text-[#0d0d0d]">
                      x2
                    </span>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono-code text-xs font-semibold border ${
                    remainingSec <= 5
                      ? 'bg-[#fff0f0] border-[#ff002a] text-[#ff002a]'
                      : 'bg-white border-[#d9d9d9] text-[#0d0d0d]'
                  }`}
                >
                  <Clock size={13} />
                  {remainingSec} сек
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-[#ececec] overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    remainingSec <= 5 ? 'bg-[#ff002a]' : 'bg-[#0d0d0d]'
                  }`}
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <div className="rounded-xl bg-[#e8f3fe] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#0c274a]">
                <BookOpen size={14} className="shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Шарт: </span>
                  <span>{roundMeta.liveQuestionTipPlayer}</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#f4f4f4] p-4 space-y-2">
                <p className="text-base leading-[1.625rem] font-medium text-[#0d0d0d]">
                  «{currentQuestion.sourceText}»
                </p>
                {currentQuestion.round === 3 && currentQuestion.requiredFact && (
                  <div>
                    <span className="inline-flex items-center rounded-full bg-[#e8f3fe] px-2.5 py-0.5 text-xs font-semibold text-[#0c274a]">
                      Міндетті факт: {currentQuestion.requiredFact}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {currentQuestion.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleOptionPick(idx)}
                  className="w-full min-h-[60px] text-left rounded-lg bg-[#fcfcfc] hover:bg-[#f4f4f4] active:scale-[0.985] border border-[#d9d9d9] p-4 flex items-start gap-3 transition-all cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-[#0d0d0d] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="text-sm sm:text-base leading-5 text-[#0d0d0d]">
                    {opt.text}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'reveal' && (
          <div className="space-y-4">
            <div
              className={`rounded-lg bg-[#fcfcfc] border p-6 text-center space-y-2 ${
                lastDelta.delta > 0
                  ? 'border-[#10a37f] animate-award-pop'
                  : 'border-[#e6e6e6]'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#676767]">
                {lastDelta.delta > 0 && <CheckCircle size={15} className="text-[#10a37f]" />}
                <span>Нәтиже ({flatIndex + 1} / {QUESTIONS.length})</span>
              </div>
              <div
                className={`text-3xl font-semibold ${
                  lastDelta.delta > 0 ? 'text-[#10a37f]' : 'text-[#676767]'
                }`}
              >
                +{lastDelta.delta} ұпай
              </div>
              <p className="text-xs text-[#424242]">{lastDelta.reason}</p>
              <div className="pt-1 text-xs font-semibold text-[#0d0d0d]">
                Жалпы ұпай: {score} · Дұрыс жауаптар: {correctCount} / {flatIndex + 1}
              </div>
            </div>

            <div className="rounded-xl bg-[#f4fbf8] border border-[#10a37f] p-5 space-y-2">
              <div className="text-xs font-semibold text-[#10a37f]">
                Дұрыс нұсқа ({OPTION_LETTERS[currentQuestion.correctIndex]}) ·{' '}
                {currentQuestion.method}
              </div>
              <p className="text-lg font-semibold text-[#0d0d0d]">
                «{currentQuestion.options[currentQuestion.correctIndex].text}»
              </p>
              <p className="text-sm text-[#424242]">{currentQuestion.explanation}</p>
            </div>

            {selectedIndex !== null && selectedIndex !== currentQuestion.correctIndex && (
              <div className="rounded-xl bg-[#fff0f0] border border-[#ffe1e0] p-4 space-y-1 text-xs">
                <div className="font-semibold text-[#ba2623]">
                  Сіздің таңдауыңыз ({OPTION_LETTERS[selectedIndex]}):
                </div>
                <div className="text-[#0d0d0d]">
                  {currentQuestion.options[selectedIndex].categoryLabel}
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={goToNext}
                className="btn-primary w-full h-12 px-5 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {flatIndex + 1 >= QUESTIONS.length
                    ? 'Қорытындыны көру'
                    : 'Келесі сұрақ'}
                  {!paused ? ` (${phaseCountdownSec} сек)` : ''}
                </span>
                <SkipNext size={16} />
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="btn-secondary w-full h-10 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {paused ? <Play size={14} /> : <Pause size={14} />}
                <span>{paused ? 'Автоматты өтуді қосу' : 'Талдауды оқу үшін кідірту'}</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'podium' && (
          <div className="space-y-4">
            <div className="rounded-lg bg-[#fcfcfc] border-2 border-[#0d0d0d] p-6 text-center space-y-5 animate-award-pop award-shimmer">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#0d0d0d] text-white flex items-center justify-center animate-medal-float">
                {correctCount >= 5 ? <Crown size={26} /> : <Award size={26} />}
              </div>

              <div className="space-y-1.5">
                <span className="inline-flex items-center rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                  {correctCount >= 8
                    ? 'Үздік нәтиже · Компрессия шебері'
                    : correctCount >= 5
                    ? 'Жақсы нәтиже · Сенімді аудармашы'
                    : 'Тест аяқталды · Жаттығуды жалғастырыңыз'}
                </span>
                <h2 className="text-2xl font-semibold text-[#0d0d0d] pt-1">
                  Жеке тест нәтижесі
                </h2>
                <p className="font-mono-code text-3xl font-semibold text-[#10a37f]">
                  {score} ұпай
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-[#f4f4f4] p-3">
                  <div className="text-[11px] text-[#676767]">Дұрыс</div>
                  <div className="font-mono-code text-base font-semibold text-[#0d0d0d]">
                    {correctCount} / {QUESTIONS.length}
                  </div>
                </div>
                <div className="rounded-xl bg-[#f4f4f4] p-3">
                  <div className="text-[11px] text-[#676767]">Дәлдік</div>
                  <div className="font-mono-code text-base font-semibold text-[#0d0d0d]">
                    {accuracyPct}%
                  </div>
                </div>
                <div className="rounded-xl bg-[#f4f4f4] p-3">
                  <div className="text-[11px] text-[#676767]">Орташа</div>
                  <div className="font-mono-code text-base font-semibold text-[#0d0d0d]">
                    {avgCorrectSec} сек
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="btn-primary w-full h-12 px-5 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Refresh size={16} />
                  <span>Тестті қайта бастау</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    celebrateAwardCeremony(
                      correctCount >= 8 ? 1 : correctCount >= 5 ? 2 : 3,
                      true
                    )
                  }
                  className="btn-secondary w-full h-11 px-4 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Award size={15} />
                  <span>Марапат әсерін қайталау</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
      <RulesOverlay open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
