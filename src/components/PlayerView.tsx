import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  LogOut,
  Send,
  Sparkles,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import { QUESTIONS, ROUND_META, getQuestionKey } from '../data/questions';
import { useCountdown } from '../hooks/useServerClock';
import {
  castVote,
  reconnectPresence,
  submitOpenAnswer,
  submitRound1Answer,
} from '../services/roomService';
import type { RoomData } from '../types/game';
import { computeNominations, deterministicShuffle } from '../utils/scoring';
import { studioSound } from '../utils/sound';
import { countWords, getWordLimitStatus } from '../utils/wordCount';

interface PlayerViewProps {
  roomCode: string;
  uid: string;
  room: RoomData;
  offsetMs: number;
  getServerNow: () => number;
  onLeave: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function PlayerView({
  roomCode,
  uid,
  room,
  offsetMs,
  getServerNow,
  onLeave,
}: PlayerViewProps) {
  const [draftText, setDraftText] = useState('');
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentQuestion = QUESTIONS[room.flatIndex] ?? QUESTIONS[0];
  const qKey = getQuestionKey(currentQuestion.round, currentQuestion.questionIndex);
  const roundMeta = ROUND_META[currentQuestion.round];

  useEffect(() => {
    void reconnectPresence(roomCode, uid).catch(() => {});
  }, [roomCode, uid]);

  useEffect(() => {
    setDraftText('');
    setSelectedRating(5);
    setError(null);
  }, [qKey, room.status]);

  const playersList = useMemo(() => {
    const raw = room.players ?? {};
    return Object.entries(raw)
      .map(([id, p]) => ({ uid: id, ...p }))
      .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  }, [room.players]);

  const me = room.players?.[uid];
  const myRank = playersList.findIndex((p) => p.uid === uid) + 1;
  const mySubmission = room.submissions?.[qKey]?.[uid];
  const myVote = room.votes?.[qKey]?.[uid];
  const myDelta = room.lastRoundDeltas?.[qKey]?.[uid];

  const { remainingSec, progress, isExpired } = useCountdown(
    room.timerEndsAt,
    room.timerDurationSec,
    offsetMs,
    room.status === 'question'
  );

  const questionStartMs =
    (room.timerEndsAt ?? 0) - (room.timerDurationSec ?? currentQuestion.durationSec) * 1000;

  const wordCount = countWords(draftText);
  const wordLimit = currentQuestion.round === 1 ? 0 : currentQuestion.wordLimit;
  const wordStatus =
    currentQuestion.round === 1 ? 'empty' : getWordLimitStatus(wordCount, wordLimit);

  const shuffledSubmissions = useMemo(() => {
    if (currentQuestion.round === 1) return [];
    const subs = room.submissions?.[qKey] ?? {};
    const items = Object.entries(subs)
      .filter(([, s]) => Boolean(s?.text?.trim()))
      .map(([authorUid, s]) => ({
        uid: authorUid,
        text: s.text ?? '',
        wordCount: s.wordCount ?? countWords(s.text ?? ''),
        isValidLength:
          (s.wordCount ?? countWords(s.text ?? '')) > 0 &&
          (s.wordCount ?? countWords(s.text ?? '')) <= currentQuestion.wordLimit,
      }));
    return deterministicShuffle(items, `${roomCode}:${qKey}`);
  }, [room.submissions, currentQuestion, roomCode, qKey]);

  const isTwoPlayerMode =
    playersList.length === 2 ||
    shuffledSubmissions.filter((s) => s.isValidLength).length === 2;

  const handleRound1Pick = async (optionIndex: number) => {
    if (busy || mySubmission || isExpired) return;
    setError(null);
    setBusy(true);
    try {
      const elapsedMs = Math.max(0, getServerNow() - questionStartMs);
      await submitRound1Answer(roomCode, qKey, uid, optionIndex, elapsedMs);
      studioSound.playSubmit();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Жауап жіберілмеді.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || mySubmission || isExpired || currentQuestion.round === 1) return;
    if (wordCount === 0 || wordCount > currentQuestion.wordLimit) return;

    setError(null);
    setBusy(true);
    try {
      const elapsedMs = Math.max(0, getServerNow() - questionStartMs);
      await submitOpenAnswer(roomCode, qKey, uid, draftText, wordCount, elapsedMs);
      studioSound.playSubmit();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Жауап жіберілмеді.');
    } finally {
      setBusy(false);
    }
  };

  const handleCastVote = async (targetUid: string, rating?: number) => {
    if (busy || myVote || targetUid === uid) return;
    setError(null);
    setBusy(true);
    try {
      await castVote(roomCode, qKey, uid, targetUid, rating);
      studioSound.playSubmit();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Дауыс беру сәтсіз аяқталды.');
    } finally {
      setBusy(false);
    }
  };

  const nominations = useMemo(() => computeNominations(playersList), [playersList]);
  const myNominations = nominations.filter((n) => n.winnerUid === uid);

  const counterColorClass =
    wordStatus === 'exceeded'
      ? 'text-rose-400 border-rose-500/40 bg-rose-500/15'
      : wordStatus === 'near'
      ? 'text-amber-300 border-amber-400/40 bg-amber-500/15'
      : wordStatus === 'ok'
      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15'
      : 'text-slate-400 border-slate-700 bg-slate-900';

  return (
    <div className="min-h-screen flex flex-col px-4 py-4 max-w-xl mx-auto">
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-white truncate">
              {me?.name ?? 'Ойыншы'}
            </div>
            <div className="text-[11px] text-slate-400">
              Бөлме: <span className="font-mono-code font-bold text-sky-400">{roomCode}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-[#162032] border border-slate-700 text-xs font-mono-code font-bold text-sky-300">
            {me?.score ?? 0} ұпай
          </div>
          <button
            type="button"
            onClick={onLeave}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-300 transition cursor-pointer"
            aria-label="Шығу"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <main className="flex-1 py-5 flex flex-col justify-center">
        {room.status === 'lobby' && (
          <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-2xl text-white">
                Сіз ойынға қосылдыңыз
              </h1>
              <p className="text-sm text-slate-400">
                Жүргізуші ойынды бастағанын күтіңіз. Экранға назар аударыңыз.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1120] border border-slate-800 text-xs font-semibold text-slate-300">
              <Users className="w-4 h-4 text-sky-400" />
              <span>Бөлмеде {playersList.length} ойыншы бар</span>
            </div>
            <div className="rounded-2xl bg-[#0B1120]/80 border border-slate-800 p-4 text-left space-y-2 text-xs text-slate-300">
              <div className="font-bold text-sky-300">Еске салу:</div>
              <p>1-раунд: 4 нұсқадан мінсіз компрессияны таңдау (15 сек).</p>
              <p>2-раунд: максимум 7 сөзбен аударып жіберу (30 сек).</p>
              <p>3-раунд: идиоманы максимум 5 сөзбен компенсациялау (25 сек, x2).</p>
            </div>
          </div>
        )}

        {room.status === 'question' && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-400/30">
                  {currentQuestion.round}-раунд · {currentQuestion.languagePair}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-mono-code font-bold text-sm px-3 py-1 rounded-full border ${
                    remainingSec <= 5
                      ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-urgent'
                      : 'bg-[#0B1120] border-slate-700 text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {remainingSec} сек
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    remainingSec <= 5 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <div className="rounded-2xl bg-[#0B1120] border border-slate-800 p-4">
                <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                  «{currentQuestion.sourceText}»
                </p>
                {currentQuestion.round === 3 && currentQuestion.requiredFact && (
                  <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[11px] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Міндетті факт: {currentQuestion.requiredFact}</span>
                  </div>
                )}
              </div>
            </div>

            {mySubmission ? (
              <div className="rounded-3xl bg-emerald-500/10 border border-emerald-400/40 p-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h2 className="font-display font-bold text-lg text-white">
                  Жауабыңыз қабылданды
                </h2>
                {mySubmission.text && (
                  <p className="text-sm text-emerald-100">«{mySubmission.text}»</p>
                )}
                <p className="text-xs text-slate-400">
                  Қалған ойыншыларды күтудеміз...
                </p>
              </div>
            ) : isExpired ? (
              <div className="rounded-3xl bg-rose-500/10 border border-rose-500/40 p-6 text-center space-y-1">
                <h2 className="font-display font-bold text-lg text-rose-200">
                  Уақыт аяқталды
                </h2>
                <p className="text-xs text-slate-400">
                  Жүргізуші келесі кезеңге өтуін күтіңіз.
                </p>
              </div>
            ) : currentQuestion.round === 1 ? (
              <div className="space-y-3">
                {currentQuestion.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy}
                    onClick={() => handleRound1Pick(idx)}
                    className="w-full text-left rounded-2xl bg-[#162032] hover:bg-slate-800 active:scale-[0.99] border border-slate-700 hover:border-sky-400/60 p-4 flex items-start gap-3 transition cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300 font-display font-bold flex items-center justify-center shrink-0">
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-sm text-slate-100 leading-relaxed">{opt.text}</span>
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={handleOpenSubmit}
                className="rounded-3xl bg-[#162032] border border-slate-700/70 p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="translation-input"
                    className="text-xs font-bold uppercase tracking-wider text-slate-300"
                  >
                    {roundMeta.title}
                  </label>
                  <span
                    className={`font-mono-code text-xs font-bold px-3 py-1 rounded-full border transition ${counterColorClass}`}
                  >
                    {wordCount} / {currentQuestion.wordLimit} сөз
                  </span>
                </div>

                <textarea
                  id="translation-input"
                  rows={3}
                  autoFocus
                  placeholder={`Қазақша ықшам аударма (ең көбі ${currentQuestion.wordLimit} сөз)...`}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="w-full rounded-2xl bg-[#0B1120] border border-slate-700 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 p-4 text-base text-white placeholder:text-slate-600 outline-none resize-none transition"
                />

                <button
                  type="submit"
                  disabled={
                    busy || wordCount === 0 || wordCount > currentQuestion.wordLimit
                  }
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl font-display font-bold text-base py-3.5 px-5 transition cursor-pointer disabled:cursor-not-allowed ${
                    wordStatus === 'exceeded'
                      ? 'bg-rose-600 text-white opacity-90'
                      : wordCount === 0
                      ? 'bg-slate-700 text-slate-400'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {wordStatus === 'exceeded'
                      ? `Сөз лимитінен асты (${wordCount}/${currentQuestion.wordLimit})`
                      : busy
                      ? 'Жіберілуде...'
                      : 'Жіберу'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}

        {room.status === 'voting' && currentQuestion.round !== 1 && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                {isTwoPlayerMode ? '2 ойыншы режимі · Бағалау' : 'Анонимді дауыс беру'}
              </span>
              <h2 className="font-display font-bold text-xl text-white">
                {isTwoPlayerMode
                  ? 'Қарсыласыңыздың аудармасын 1–5 шкаламен бағалаңыз'
                  : 'Ең дәл әрі ықшам нұсқаға дауыс беріңіз'}
              </h2>
            </div>

            {myVote ? (
              <div className="rounded-3xl bg-indigo-500/10 border border-indigo-400/40 p-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-indigo-400 mx-auto" />
                <h3 className="font-display font-bold text-lg text-white">
                  Дауысыңыз тіркелді
                </h3>
                <p className="text-xs text-slate-400">
                  Жүргізуші нәтижені ашқанын күтудеміз...
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {shuffledSubmissions.map((sub, idx) => {
                  const isMine = sub.uid === uid;
                  return (
                    <div
                      key={sub.uid}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        isMine
                          ? 'bg-slate-900/60 border-slate-800 opacity-75'
                          : 'bg-[#162032] border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-400">
                          {isMine ? 'Сіздің жауабыңыз (бұғатталған)' : `Нұсқа #${idx + 1}`}
                        </span>
                        <span className="font-mono-code text-slate-300">
                          {sub.wordCount} сөз
                        </span>
                      </div>

                      <p className="text-base font-semibold text-white leading-relaxed">
                        «{sub.text}»
                      </p>

                      {!isMine &&
                        (isTwoPlayerMode ? (
                          <div className="pt-2 space-y-3">
                            <div className="flex items-center justify-between gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setSelectedRating(star)}
                                  className={`flex-1 py-2 rounded-xl border font-bold text-sm inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                                    selectedRating >= star
                                      ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                                      : 'bg-[#0B1120] border-slate-700 text-slate-500'
                                  }`}
                                >
                                  <Star className="w-3.5 h-3.5" />
                                  <span>{star}</span>
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCastVote(sub.uid, selectedRating)}
                              className="w-full rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-display font-bold text-sm py-3 transition cursor-pointer"
                            >
                              {selectedRating} балл беру
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleCastVote(sub.uid)}
                            className="w-full rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-display font-bold text-sm py-2.5 transition cursor-pointer"
                          >
                            Осы нұсқаға дауыс беру
                          </button>
                        ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {room.status === 'reveal' && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 text-center space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Осы сұрақ бойынша нәтиже
              </div>
              <div
                className={`font-display font-black text-4xl ${
                  (myDelta?.delta ?? 0) > 0 ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                +{myDelta?.delta ?? 0} ұпай
              </div>
              <p className="text-xs text-slate-300">{myDelta?.reason ?? ''}</p>
              <div className="pt-2 text-xs text-sky-300 font-semibold">
                Ағымдағы орын: #{myRank || 1} · Барлығы {me?.score ?? 0} ұпай
              </div>
            </div>

            <div className="rounded-3xl bg-emerald-500/10 border border-emerald-400/40 p-5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Эталон аударма · {currentQuestion.method}
              </div>
              <p className="font-display font-bold text-lg text-white">
                «
                {currentQuestion.round === 1
                  ? currentQuestion.options[currentQuestion.correctIndex].text
                  : currentQuestion.referenceAnswer}
                »
              </p>
              <p className="text-xs text-emerald-100/90">{currentQuestion.explanation}</p>
            </div>
          </div>
        )}

        {room.status === 'podium' && (
          <div className="rounded-3xl bg-[#162032] border border-slate-700/70 p-6 text-center space-y-6">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Crown className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Ойын аяқталды
              </span>
              <h2 className="font-display font-black text-3xl text-white">
                Сіз {myRank || 1}-орын алдыңыз
              </h2>
              <p className="font-mono-code font-bold text-xl text-sky-400">
                {me?.score ?? 0} ұпай
              </p>
            </div>

            {myNominations.length > 0 && (
              <div className="space-y-2 text-left">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300 text-center">
                  Сіздің номинацияларыңыз
                </div>
                {myNominations.map((nom) => (
                  <div
                    key={nom.id}
                    className="rounded-2xl bg-amber-500/10 border border-amber-400/40 p-3.5 flex items-center gap-3"
                  >
                    <Award className="w-5 h-5 text-amber-300 shrink-0" />
                    <div>
                      <div className="font-display font-bold text-sm text-white">
                        {nom.title}
                      </div>
                      <div className="text-xs text-amber-200">{nom.metricLabel}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 text-left">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Қорытынды кесте
              </div>
              {playersList.slice(0, 5).map((p, idx) => (
                <div
                  key={p.uid}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2 text-sm border ${
                    p.uid === uid
                      ? 'bg-sky-500/15 border-sky-400/40 text-white'
                      : 'bg-[#0B1120] border-slate-800 text-slate-300'
                  }`}
                >
                  <span>
                    {idx + 1}. {p.name}
                  </span>
                  <span className="font-mono-code font-bold text-sky-400">{p.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
