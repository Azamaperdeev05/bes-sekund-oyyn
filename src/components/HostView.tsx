import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  LogOut,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Star,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { QUESTIONS, ROUND_META, getQuestionKey } from '../data/questions';
import { useCountdown } from '../hooks/useServerClock';
import {
  advanceOrFinish,
  moveToVoting,
  removePlayer,
  resetRoomToLobby,
  revealAndScore,
  setExpertPick,
  startQuestion,
} from '../services/roomService';
import type { RoomData } from '../types/game';
import { computeNominations, deterministicShuffle } from '../utils/scoring';
import { studioSound } from '../utils/sound';
import { countWords } from '../utils/wordCount';

interface HostViewProps {
  roomCode: string;
  room: RoomData;
  offsetMs: number;
  getServerNow: () => number;
  onLeave: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function HostView({
  roomCode,
  room,
  offsetMs,
  getServerNow,
  onLeave,
}: HostViewProps) {
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(() => studioSound.isMuted());
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const lastSoundPhaseRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);

  const currentQuestion = QUESTIONS[room.flatIndex] ?? QUESTIONS[0];
  const qKey = getQuestionKey(currentQuestion.round, currentQuestion.questionIndex);
  const roundMeta = ROUND_META[currentQuestion.round];

  const playersList = useMemo(() => {
    const raw = room.players ?? {};
    return Object.entries(raw)
      .map(([uid, p]) => ({ uid, ...p }))
      .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  }, [room.players]);

  const submissionsMap = room.submissions?.[qKey] ?? {};
  const votesMap = room.votes?.[qKey] ?? {};
  const expertPickUid = room.expertPicks?.[qKey];
  const deltasMap = room.lastRoundDeltas?.[qKey] ?? {};

  const { remainingSec, progress, isExpired } = useCountdown(
    room.timerEndsAt,
    room.timerDurationSec,
    offsetMs,
    room.status === 'question'
  );

  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?room=${roomCode}`;
  }, [roomCode]);

  const submittedCount = useMemo(() => {
    return playersList.filter((p) => Boolean(submissionsMap[p.uid])).length;
  }, [playersList, submissionsMap]);

  const validOpenSubmissions = useMemo(() => {
    if (currentQuestion.round === 1) return [];
    const items = Object.entries(submissionsMap)
      .filter(([, sub]) => Boolean(sub?.text?.trim()))
      .map(([uid, sub]) => ({
        uid,
        text: sub.text ?? '',
        wordCount: sub.wordCount ?? countWords(sub.text ?? ''),
        elapsedMs: sub.elapsedMs ?? 0,
        isValidLength:
          (sub.wordCount ?? countWords(sub.text ?? '')) > 0 &&
          (sub.wordCount ?? countWords(sub.text ?? '')) <= currentQuestion.wordLimit,
      }));
    return deterministicShuffle(items, `${roomCode}:${qKey}`);
  }, [submissionsMap, currentQuestion, roomCode, qKey]);

  const isTwoPlayerMode =
    playersList.length === 2 ||
    validOpenSubmissions.filter((s) => s.isValidLength).length === 2;

  const expectedVotersCount = useMemo(() => {
    const validCount = validOpenSubmissions.filter((s) => s.isValidLength).length;
    if (validCount <= 1) return 0;
    return playersList.length;
  }, [playersList.length, validOpenSubmissions]);

  const votesCastCount = Object.keys(votesMap).length;

  useEffect(() => {
    if (room.status === 'question' && remainingSec > 0 && remainingSec <= 5 && remainingSec !== lastTickSecRef.current) {
      lastTickSecRef.current = remainingSec;
      studioSound.playTick(remainingSec <= 3);
    }
    if (room.status !== 'question') {
      lastTickSecRef.current = -1;
    }
  }, [room.status, remainingSec]);

  useEffect(() => {
    const key = `${room.status}:${qKey}`;
    if (lastSoundPhaseRef.current === key) return;
    lastSoundPhaseRef.current = key;

    if (room.status === 'reveal') {
      studioSound.playReveal();
    } else if (room.status === 'podium') {
      studioSound.playPodium();
      try {
        void confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 },
        });
      } catch {
        // Ignore confetti errors in headless browsers
      }
    }
  }, [room.status, qKey]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    studioSound.setMuted(next);
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const runAction = async (fn: () => Promise<void>) => {
    setActionError(null);
    setActionBusy(true);
    try {
      await fn();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Әрекетті орындау мүмкін болмады.');
    } finally {
      setActionBusy(false);
    }
  };

  const nominations = useMemo(() => computeNominations(playersList), [playersList]);

  const topThree = playersList.slice(0, 3);

  return (
    <div className="min-h-screen flex flex-col px-4 py-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-lg text-white">5 СЕКУНД</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                ЖҮРГІЗУШІ
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {room.status === 'lobby'
                ? 'Ойыншыларды күту залы'
                : room.status === 'podium'
                ? 'Финалдық қорытынды'
                : `${currentQuestion.round}-раунд · ${room.flatIndex + 1} / ${QUESTIONS.length} сұрақ`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#162032] border border-slate-700 hover:border-sky-400/50 transition cursor-pointer"
            title="Сілтемені көшіру"
          >
            <span className="text-xs text-slate-400">Код:</span>
            <span className="font-mono-code font-bold text-base tracking-widest text-sky-400">
              {roomCode}
            </span>
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#162032] border border-slate-800 text-xs font-semibold text-slate-300">
            <Users className="w-4 h-4 text-sky-400" />
            <span>{playersList.length} / 10</span>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className="p-2 rounded-xl bg-[#162032] border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
            aria-label={muted ? 'Дыбысты қосу' : 'Дыбысты өшіру'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-500/40 text-xs font-semibold text-slate-400 hover:text-rose-300 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Шығу</span>
          </button>
        </div>
      </header>

      {actionError && (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
          {actionError}
        </div>
      )}

      <main className="flex-1 py-6">
        {room.status === 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-3xl bg-[#162032] border border-slate-700/70 p-6 sm:p-8 text-center space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  Қосылу сілтемесі немесе QR-код
                </p>
                <div className="font-mono-code font-black text-5xl sm:text-6xl tracking-[0.22em] text-white py-2">
                  {roomCode}
                </div>
              </div>

              <div className="inline-block p-4 rounded-2xl bg-white shadow-xl">
                <QRCodeSVG value={joinUrl} size={184} level="M" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-sky-400/50 px-4 py-2.5 text-xs font-medium text-slate-300 transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-300">Сілтеме көшірілді</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span className="truncate">{joinUrl}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-xl text-white">
                      Қосылған ойыншылар ({playersList.length} / 10)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      2–10 ойыншы ұсынылады. 2 ойыншы болса, 1–5 бағалау режимі автоматты қосылады.
                    </p>
                  </div>
                </div>

                {playersList.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1120]/60 p-8 text-center text-sm text-slate-400">
                    Студенттер QR-кодты сканерлеп немесе {roomCode} кодын теріп кіруін күтудеміз...
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {playersList.map((player) => (
                      <div
                        key={player.uid}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#0B1120] border border-slate-800 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              player.online ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          <span className="text-sm font-semibold text-white truncate">
                            {player.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => runAction(() => removePlayer(roomCode, player.uid))}
                          className="text-slate-500 hover:text-rose-400 transition p-1 cursor-pointer"
                          title="Ойыншыны алып тастау"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    10 тапсырма · 3 кезең · RU → KZ және EN → KZ
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy || playersList.length === 0}
                    onClick={() => runAction(() => startQuestion(roomCode, 0, getServerNow()))}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-bold text-base px-7 py-3.5 transition cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-emerald-500/20"
                  >
                    <Play className="w-5 h-5" />
                    <span>Ойынды бастау</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#162032]/70 border border-slate-800 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {[1, 2, 3].map((r) => {
                  const m = ROUND_META[r as 1 | 2 | 3];
                  return (
                    <div key={r} className="space-y-1">
                      <div className="font-display font-bold text-slate-200">
                        {r}. {m.title}
                      </div>
                      <div className="text-slate-400">{m.mechanics}</div>
                      <div className="text-sky-400 font-semibold">{m.durationSec} сек</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {room.status === 'question' && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 sm:p-8 space-y-6 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-bold">
                    {currentQuestion.round}-раунд: {roundMeta.title}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold">
                    {currentQuestion.languagePair}
                  </span>
                  {currentQuestion.round === 3 && (
                    <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
                      x2 ҰПАЙ
                    </span>
                  )}
                  {currentQuestion.round !== 1 && (
                    <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 text-xs font-bold">
                      Лимит: макс. {currentQuestion.wordLimit} сөз
                    </span>
                  )}
                </div>

                <div
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl border font-mono-code font-bold text-xl ${
                    remainingSec <= 5
                      ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-urgent'
                      : 'bg-[#0B1120] border-slate-700 text-white'
                  }`}
                >
                  <Clock className="w-5 h-5" />
                  <span>{remainingSec} сек</span>
                </div>
              </div>

              <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    remainingSec <= 5 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <div className="rounded-2xl bg-[#0B1120] border border-slate-800 p-6 sm:p-8">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Түпнұсқа сөйлем
                </div>
                <p className="font-display font-bold text-xl sm:text-3xl text-white leading-snug">
                  «{currentQuestion.sourceText}»
                </p>
                {currentQuestion.round === 3 && currentQuestion.requiredFact && (
                  <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs font-semibold">
                    <Sparkles className="w-4 h-4" />
                    <span>Міндетті факт: {currentQuestion.requiredFact}</span>
                  </div>
                )}
              </div>

              {currentQuestion.round === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {currentQuestion.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#0B1120]/90 border border-slate-700/80 p-4 flex items-start gap-3"
                    >
                      <span className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300 font-display font-bold flex items-center justify-center shrink-0">
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="text-sm sm:text-base text-slate-100 leading-relaxed">
                        {opt.text}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-3 text-sm">
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>
                      Жіберілді: {submittedCount} / {playersList.length}
                    </span>
                  </span>
                  {isExpired && (
                    <span className="text-xs font-semibold text-amber-300">
                      Уақыт аяқталды
                    </span>
                  )}
                </div>

                {currentQuestion.round === 1 ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runAction(() => revealAndScore(roomCode, room))}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold px-6 py-3.5 transition cursor-pointer"
                  >
                    <span>Жауапты ашу</span>
                    <SkipForward className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runAction(() => moveToVoting(roomCode, room))}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-display font-bold px-6 py-3.5 transition cursor-pointer"
                  >
                    <span>
                      {validOpenSubmissions.filter((s) => s.isValidLength).length > 1
                        ? 'Анонимді дауыс беруге өту'
                        : 'Эталонды көрсету'}
                    </span>
                    <SkipForward className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {room.status === 'voting' && currentQuestion.round !== 1 && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    {isTwoPlayerMode
                      ? '2 ойыншы режимі · 1–5 бағалау + Сарапшы таңдауы'
                      : 'Жасырын дауыс беру кезеңі'}
                  </span>
                  <h2 className="font-display font-bold text-2xl text-white mt-1">
                    Ең дәл әрі ықшам аударманы таңдаңыз
                  </h2>
                </div>
                <div className="px-4 py-2 rounded-xl bg-[#0B1120] border border-slate-700 text-sm font-semibold text-slate-200">
                  Дауыс берілді: {votesCastCount} / {expectedVotersCount}
                </div>
              </div>

              <div className="rounded-2xl bg-[#0B1120] border border-slate-800 px-5 py-4 text-sm text-slate-300">
                «{currentQuestion.sourceText}»
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {validOpenSubmissions.map((sub, idx) => {
                  const isExpertPick = expertPickUid === sub.uid;
                  const canExpertPick =
                    (currentQuestion.round === 3 || isTwoPlayerMode) && sub.isValidLength;
                  return (
                    <div
                      key={sub.uid}
                      className={`rounded-2xl p-5 border transition flex flex-col justify-between gap-4 ${
                        isExpertPick
                          ? 'bg-amber-500/10 border-amber-400/60'
                          : 'bg-[#0B1120] border-slate-800'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Нұсқа #{idx + 1} (Авторы жасырын)
                          </span>
                          <span
                            className={`text-xs font-mono-code font-bold px-2.5 py-0.5 rounded-full ${
                              sub.isValidLength
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {sub.wordCount} / {currentQuestion.wordLimit} сөз
                          </span>
                        </div>
                        <p className="text-lg font-semibold text-white leading-relaxed">
                          «{sub.text}»
                        </p>
                      </div>

                      {canExpertPick && (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(() =>
                              setExpertPick(roomCode, qKey, isExpertPick ? null : sub.uid)
                            )
                          }
                          className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                            isExpertPick
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          <Star className="w-4 h-4" />
                          <span>
                            {isExpertPick
                              ? `Сарапшы таңдауы (+${currentQuestion.round === 3 ? 150 : 100})`
                              : `Сарапшы таңдауын беру (+${currentQuestion.round === 3 ? 150 : 100})`}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <p className="text-xs text-slate-400">
                  {currentQuestion.round === 3
                    ? '3-раундта жүргізушінің «Сарапшы таңдауы» +150 бонус береді.'
                    : 'Дауыс беру аяқталғанда нәтижелер мен эталон аударманы ашыңыз.'}
                </p>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runAction(() => revealAndScore(roomCode, room))}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold px-7 py-3.5 transition cursor-pointer"
                >
                  <span>Нәтижені ашу</span>
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {room.status === 'reveal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {currentQuestion.round === 1 ? (
                <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 space-y-5">
                  <div className="space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      1-раунд талдауы · {currentQuestion.method}
                    </span>
                    <h2 className="font-display font-bold text-xl text-white">
                      «{currentQuestion.sourceText}»
                    </h2>
                  </div>

                  <div className="space-y-3">
                    {currentQuestion.options.map((opt, idx) => {
                      const isCorrect = idx === currentQuestion.correctIndex;
                      const voters = playersList.filter(
                        (p) => submissionsMap[p.uid]?.optionIndex === idx
                      );
                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl p-4 border space-y-2 ${
                            isCorrect
                              ? 'bg-emerald-500/10 border-emerald-400/60'
                              : 'bg-[#0B1120] border-slate-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-7 h-7 rounded-lg font-display font-bold text-sm flex items-center justify-center ${
                                  isCorrect
                                    ? 'bg-emerald-400 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {OPTION_LETTERS[idx]}
                              </span>
                              <span
                                className={`text-xs font-bold ${
                                  isCorrect ? 'text-emerald-300' : 'text-slate-400'
                                }`}
                              >
                                {opt.categoryLabel}
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-slate-300">
                              {voters.length} ойыншы
                            </span>
                          </div>
                          <p className="text-base text-white font-medium">{opt.text}</p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-4 text-sm text-sky-100">
                    <span className="font-bold text-sky-300">Түсіндірме: </span>
                    {currentQuestion.explanation}
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 space-y-5">
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/50 p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                        Эталон аударма ({countWords(currentQuestion.referenceAnswer)} сөз)
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200">
                        {currentQuestion.method}
                      </span>
                    </div>
                    <p className="font-display font-bold text-xl sm:text-2xl text-white">
                      «{currentQuestion.referenceAnswer}»
                    </p>
                    <p className="text-xs sm:text-sm text-emerald-100/90 pt-1">
                      {currentQuestion.explanation}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Қатысушылардың аудармалары
                    </h3>
                    {validOpenSubmissions.length === 0 ? (
                      <div className="rounded-2xl bg-[#0B1120] border border-slate-800 p-5 text-sm text-slate-400">
                        Бұл сұраққа жауап жіберілмеді.
                      </div>
                    ) : (
                      validOpenSubmissions.map((sub) => {
                        const author = playersList.find((p) => p.uid === sub.uid);
                        const isExpert = expertPickUid === sub.uid;
                        const receivedVotes = Object.values(votesMap).filter(
                          (v) => v.targetUid === sub.uid
                        );
                        const delta = deltasMap[sub.uid]?.delta ?? 0;

                        return (
                          <div
                            key={sub.uid}
                            className={`rounded-2xl p-4 border space-y-2 ${
                              isExpert
                                ? 'bg-amber-500/10 border-amber-400/50'
                                : 'bg-[#0B1120] border-slate-800'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-display font-bold text-sm text-white">
                                  {author?.name ?? 'Ойыншы'}
                                </span>
                                {isExpert && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-bold">
                                    <Star className="w-3 h-3" />
                                    Сарапшы таңдауы
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono-code text-slate-400">
                                  {sub.wordCount} сөз
                                </span>
                                {isTwoPlayerMode && receivedVotes[0]?.rating ? (
                                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
                                    Баға: {receivedVotes[0].rating}/5
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
                                    {receivedVotes.length} дауыс
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                                  +{delta}
                                </span>
                              </div>
                            </div>
                            <p className="text-base text-slate-100">«{sub.text}»</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 rounded-3xl bg-[#162032] border border-slate-700/70 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-white">
                  Көшбасшылар кестесі
                </h3>
                <span className="text-xs text-slate-400">
                  {room.flatIndex + 1} / {QUESTIONS.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {playersList.slice(0, 6).map((p, index) => {
                  const delta = deltasMap[p.uid]?.delta ?? 0;
                  return (
                    <div
                      key={p.uid}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#0B1120] border border-slate-800 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-800 text-xs font-bold text-slate-300 flex items-center justify-center shrink-0">
                          {index + 1}
                        </span>
                        <span className="text-sm font-semibold text-white truncate">
                          {p.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {delta > 0 && (
                          <span className="text-[11px] font-bold text-emerald-400">
                            +{delta}
                          </span>
                        )}
                        <span className="font-mono-code font-bold text-sm text-sky-400">
                          {p.score}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={actionBusy}
                onClick={() => runAction(() => advanceOrFinish(roomCode, room, getServerNow()))}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold py-3.5 px-5 transition cursor-pointer"
              >
                <span>
                  {room.flatIndex + 1 >= QUESTIONS.length
                    ? 'Қорытынды подиумға өту'
                    : 'Келесі сұрақ'}
                </span>
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {room.status === 'podium' && (
          <div className="space-y-8">
            <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 sm:p-10 text-center space-y-8">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
                  <Crown className="w-4 h-4" />
                  <span>ОЙЫН АЯҚТАЛДЫ · ПОДИУМ</span>
                </div>
                <h2 className="font-display font-black text-3xl sm:text-4xl text-white">
                  Жеңімпаздар мен номинациялар
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end max-w-3xl mx-auto">
                {[topThree[1], topThree[0], topThree[2]].map((player, visualIdx) => {
                  const place = visualIdx === 0 ? 2 : visualIdx === 1 ? 1 : 3;
                  if (!player) {
                    return <div key={place} className="hidden sm:block" />;
                  }
                  const heightClass =
                    place === 1
                      ? 'sm:py-8 border-amber-400/60 bg-amber-500/10'
                      : place === 2
                      ? 'sm:py-6 border-slate-500/50 bg-slate-800/40'
                      : 'sm:py-4 border-orange-500/40 bg-orange-500/10';
                  return (
                    <div
                      key={player.uid}
                      className={`rounded-3xl border p-5 space-y-2 ${heightClass}`}
                    >
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        {place}-орын
                      </div>
                      <div className="font-display font-extrabold text-xl text-white truncate">
                        {player.name}
                      </div>
                      <div className="font-mono-code font-bold text-2xl text-sky-400">
                        {player.score} ұпай
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                {nominations.map((nom) => (
                  <div
                    key={nom.id}
                    className="rounded-2xl bg-[#0B1120] border border-slate-800 p-5 space-y-2"
                  >
                    <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
                      <Award className="w-4 h-4" />
                      <span>{nom.title}</span>
                    </div>
                    <div className="font-display font-bold text-lg text-white">
                      {nom.winnerName ?? 'Анықталмады'}
                    </div>
                    <div className="text-xs text-sky-400 font-semibold">{nom.metricLabel}</div>
                    <p className="text-xs text-slate-400">{nom.subtitle}</p>
                  </div>
                ))}
              </div>

              <div className="max-w-2xl mx-auto text-left space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Толық рейтинг
                </h3>
                {playersList.map((p, idx) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between rounded-xl bg-[#0B1120] border border-slate-800 px-4 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-white">
                      {idx + 1}. {p.name}
                    </span>
                    <span className="font-mono-code font-bold text-sky-400">{p.score}</span>
                  </div>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runAction(() => resetRoomToLobby(roomCode, room))}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-display font-bold px-7 py-3.5 transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Дәл осы құраммен қайта ойнау</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
