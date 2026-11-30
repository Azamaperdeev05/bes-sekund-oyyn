import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Award,
  Bolt,
  BookOpen,
  CheckCircle,
  Clock,
  Crown,
  Edit,
  Logout,
  Refresh,
  Send,
  Star,
  Users,
} from 'reicon-react';
import { QUESTIONS, ROUND_META, getQuestionKey } from '../data/questions';
import { useCountdown } from '../hooks/useServerClock';
import {
  castVote,
  reconnectPresence,
  submitOpenAnswer,
  submitRound1Answer,
  updatePlayerName,
} from '../services/roomService';
import type { RoomData } from '../types/game';
import {
  celebrateAwardCeremony,
  celebratePointsEarned,
  triggerHaptic,
} from '../utils/celebration';
import { computeNominations, deterministicShuffle } from '../utils/scoring';
import { studioSound } from '../utils/sound';
import { countWords, getWordLimitStatus } from '../utils/wordCount';
import { RulesOverlay } from './RulesOverlay';

interface PlayerViewProps {
  roomCode: string;
  uid: string;
  room: RoomData;
  offsetMs: number;
  getServerNow: () => number;
  isAutoNamed: boolean;
  onRenamed: (newName: string) => void;
  onLeave: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function PlayerView({
  roomCode,
  uid,
  room,
  offsetMs,
  getServerNow,
  isAutoNamed,
  onRenamed,
  onLeave,
}: PlayerViewProps) {
  const me = room.players?.[uid];
  const [draftText, setDraftText] = useState('');
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [nameInput, setNameInput] = useState(me?.name ?? '');
  const [editingName, setEditingName] = useState(isAutoNamed);
  const [nameSavedBanner, setNameSavedBanner] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastCelebratedKeyRef = useRef<string>('');

  const currentQuestion = QUESTIONS[room.flatIndex] ?? QUESTIONS[0];
  const qKey = getQuestionKey(currentQuestion.round, currentQuestion.questionIndex);
  const roundMeta = ROUND_META[currentQuestion.round];

  useEffect(() => {
    void reconnectPresence(roomCode, uid).catch(() => {});
  }, [roomCode, uid]);

  useEffect(() => {
    if (me?.name && !editingName) {
      setNameInput(me.name);
    }
  }, [me?.name, editingName]);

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

  const myRank = playersList.findIndex((p) => p.uid === uid) + 1;
  const mySubmission = room.submissions?.[qKey]?.[uid];
  const myVote = room.votes?.[qKey]?.[uid];
  const myDelta = room.lastRoundDeltas?.[qKey]?.[uid];
  const wasExpertPick = room.expertPicks?.[qKey] === uid;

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

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || nameInput.trim().length < 2) return;
    setError(null);
    setBusy(true);
    try {
      const saved = await updatePlayerName(roomCode, uid, nameInput);
      onRenamed(saved);
      setEditingName(false);
      setNameSavedBanner(true);
      window.setTimeout(() => setNameSavedBanner(false), 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Есімді сақтау мүмкін болмады.');
    } finally {
      setBusy(false);
    }
  };

  const handleRound1Pick = async (optionIndex: number) => {
    if (busy || mySubmission || isExpired) return;
    setError(null);
    setBusy(true);
    try {
      const elapsedMs = Math.max(0, getServerNow() - questionStartMs);
      await submitRound1Answer(roomCode, qKey, uid, optionIndex, elapsedMs);
      studioSound.playSubmit();
      triggerHaptic(14);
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
      triggerHaptic(14);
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

  useEffect(() => {
    const key = `${room.status}:${qKey}`;
    if (lastCelebratedKeyRef.current === key) return;

    if (room.status === 'reveal' && (myDelta?.delta ?? 0) > 0) {
      lastCelebratedKeyRef.current = key;
      celebratePointsEarned(wasExpertPick);
    } else if (room.status === 'podium') {
      lastCelebratedKeyRef.current = key;
      celebrateAwardCeremony(myRank || 1, myNominations.length > 0);
    }
  }, [room.status, qKey, myDelta?.delta, wasExpertPick, myRank, myNominations.length]);

  const counterColorClass =
    wordStatus === 'exceeded'
      ? 'bg-[#fff0f0] text-[#ba2623] border-[#ff002a]'
      : wordStatus === 'near'
      ? 'bg-[#f4f4f4] text-[#0d0d0d] border-[#9b9b9b]'
      : wordStatus === 'ok'
      ? 'bg-[#f4fbf8] text-[#10a37f] border-[#10a37f]'
      : 'bg-[#fcfcfc] text-[#676767] border-[#e6e6e6]';

  const isCompactTopPhase =
    room.status === 'question' || room.status === 'voting';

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
                {me?.name ?? 'Ойыншы'}
              </div>
              <div className="text-[11px] text-[#676767] leading-tight">
                Бөлме: <span className="font-mono-code font-semibold text-[#0d0d0d]">{roomCode}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-[#f4f4f4] px-3 py-1 font-mono-code text-xs font-semibold text-[#0d0d0d]">
              {me?.score ?? 0} ұпай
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
              onClick={onLeave}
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
          isCompactTopPhase ? 'justify-start' : 'justify-center'
        }`}
      >
        {error && (
          <div className="mb-4 rounded-lg bg-[#fff0f0] border border-[#ffe1e0] px-3.5 py-2.5 text-xs text-[#ba2623]">
            {error}
          </div>
        )}

        {room.status === 'lobby' && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
            <div className="text-center space-y-2">
              <CheckCircle size={32} className="text-[#10a37f] mx-auto" />
              <h1 className="text-2xl font-semibold text-[#0d0d0d]">
                Бөлмеге қосылдыңыз
              </h1>
              <p className="text-sm text-[#676767]">
                Жүргізуші ойынды бастағанын күтіңіз.
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                  <Users size={14} className="text-[#676767]" />
                  <span>Бөлмеде {playersList.length} ойыншы бар</span>
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#f4f4f4] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#424242]">
                  Ойындағы есіміңіз
                </span>
                {!editingName && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameInput(me?.name ?? '');
                      setEditingName(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2964aa] hover:text-[#749ac8] cursor-pointer"
                  >
                    <Edit size={13} />
                    <span>Өзгерту</span>
                  </button>
                )}
              </div>

              {editingName ? (
                <form onSubmit={handleRenameSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    placeholder="Өз есіміңізді жазыңыз..."
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="input-chatgpt flex-1 min-w-0"
                    required
                  />
                  <button
                    type="submit"
                    disabled={busy || nameInput.trim().length < 2}
                    className="btn-primary h-10 px-4 shrink-0 cursor-pointer"
                  >
                    Сақтау
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between text-sm font-semibold text-[#0d0d0d]">
                  <span>{me?.name}</span>
                  {nameSavedBanner && (
                    <span className="text-xs font-medium text-[#10a37f]">Сақталды</span>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#f4f4f4] p-4 space-y-1.5 text-xs text-[#676767]">
              <div className="font-semibold text-[#0d0d0d]">Ойын ережесі:</div>
              <p>1-раунд: 4 нұсқадан мінсіз компрессияны таңдау (25 сек).</p>
              <p>2-раунд: максимум 7 сөзбен аударып жіберу (45 сек).</p>
              <p>3-раунд: идиоманы максимум 5 сөзбен компенсациялау (40 сек, x2).</p>
            </div>
          </div>
        )}

        {room.status === 'round_intro' && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[#0d0d0d] text-white px-3 py-1 text-xs font-semibold">
                {currentQuestion.round}-раунд басталуда
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="rounded-full bg-white border border-[#d9d9d9] px-2.5 py-0.5 font-mono-code font-semibold text-[#0d0d0d]">
                  {roundMeta.durationSec} сек
                </span>
                {roundMeta.wordLimit && (
                  <span className="rounded-full bg-[#e8f3fe] px-2.5 py-0.5 font-semibold text-[#0c274a]">
                    макс. {roundMeta.wordLimit} сөз
                  </span>
                )}
                {roundMeta.multiplier > 1 && (
                  <span className="rounded-full bg-[#ab68ff]/15 px-2.5 py-0.5 font-semibold text-[#0d0d0d]">
                    x{roundMeta.multiplier}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[#0d0d0d]">
                {roundMeta.title}
              </h2>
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

            <p className="text-center text-xs font-medium text-[#676767]">
              Жақын секундта тапсырма ашылады — дайын болыңыз.
            </p>
          </div>
        )}

        {room.status === 'question' && (
          <div className="space-y-4">
            <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                  {currentQuestion.round}-раунд · {currentQuestion.languagePair}
                </span>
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

            {mySubmission ? (
              <div className="rounded-lg bg-[#f4fbf8] border border-[#10a37f] p-6 text-center space-y-2">
                <CheckCircle size={32} className="text-[#10a37f] mx-auto" />
                <h2 className="text-lg font-semibold text-[#0d0d0d]">
                  Жауабыңыз қабылданды
                </h2>
                {mySubmission.text && (
                  <p className="text-sm text-[#424242]">«{mySubmission.text}»</p>
                )}
                <p className="text-xs text-[#676767]">Қалған ойыншыларды күтудеміз...</p>
              </div>
            ) : isExpired ? (
              <div className="rounded-lg bg-[#fff0f0] border border-[#ffe1e0] p-6 text-center space-y-1">
                <h2 className="text-lg font-semibold text-[#ba2623]">Уақыт аяқталды</h2>
                <p className="text-xs text-[#676767]">
                  Жүргізуші келесі кезеңге өтуін күтіңіз.
                </p>
              </div>
            ) : currentQuestion.round === 1 ? (
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy}
                    onClick={() => handleRound1Pick(idx)}
                    className="w-full min-h-[56px] text-left rounded-lg bg-[#fcfcfc] hover:bg-[#f4f4f4] active:scale-[0.985] border border-[#d9d9d9] p-4 flex items-start gap-3 transition-all cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#0d0d0d] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-sm leading-5 text-[#0d0d0d]">{opt.text}</span>
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={handleOpenSubmit}
                className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="translation-input"
                    className="text-xs font-semibold text-[#424242]"
                  >
                    {roundMeta.title}
                  </label>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono-code text-xs font-semibold ${counterColorClass}`}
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
                  className="input-chatgpt w-full resize-none"
                />

                <button
                  type="submit"
                  disabled={
                    busy || wordCount === 0 || wordCount > currentQuestion.wordLimit
                  }
                  className={`w-full h-12 px-5 inline-flex items-center justify-center gap-2 cursor-pointer ${
                    wordStatus === 'exceeded' ? 'btn-danger' : 'btn-primary'
                  }`}
                >
                  <Send size={15} />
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
            <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-5 space-y-2">
              <span className="text-xs font-semibold text-[#676767]">
                {isTwoPlayerMode ? '2 ойыншы режимі · Бағалау' : 'Анонимді дауыс беру'}
              </span>
              <h2 className="text-xl font-semibold text-[#0d0d0d]">
                {isTwoPlayerMode
                  ? 'Қарсыласыңыздың аудармасын 1–5 шкаламен бағалаңыз'
                  : 'Ең дәл әрі ықшам нұсқаға дауыс беріңіз'}
              </h2>
              <p className="text-xs text-[#0c274a] bg-[#e8f3fe] rounded-xl px-3 py-2">
                {isTwoPlayerMode
                  ? 'Өз жауабыңыз бұғатталған. Қарсыластың нұсқасын 1-ден 5-ке дейін бағалаңыз — нәтиже автоматты ашылады.'
                  : 'Авторлар жасырын. Өз жауабыңыздан басқа ең сапалы аудармаға дауыс беріңіз.'}
              </p>
            </div>

            {myVote ? (
              <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 text-center space-y-2">
                <CheckCircle size={32} className="text-[#10a37f] mx-auto" />
                <h3 className="text-lg font-semibold text-[#0d0d0d]">Дауысыңыз тіркелді</h3>
                <p className="text-xs text-[#676767]">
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
                      className={`rounded-xl p-4 space-y-3 ${
                        isMine
                          ? 'bg-[#f9f9f9] border border-[#e6e6e6] opacity-75'
                          : 'bg-[#f4f4f4]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#676767]">
                          {isMine ? 'Сіздің жауабыңыз (бұғатталған)' : `Нұсқа #${idx + 1}`}
                        </span>
                        <span className="font-mono-code font-medium text-[#424242]">
                          {sub.wordCount} сөз
                        </span>
                      </div>

                      <p className="text-base font-medium text-[#0d0d0d]">«{sub.text}»</p>

                      {!isMine &&
                        (isTwoPlayerMode ? (
                          <div className="pt-1 space-y-3">
                            <div className="flex items-center justify-between gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic(10);
                                    setSelectedRating(star);
                                  }}
                                  className={`flex-1 h-11 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                    selectedRating >= star
                                      ? 'bg-[#e8f3fe] border-[#3a83f7] text-[#0c274a]'
                                      : 'bg-white border-[#d9d9d9] text-[#676767]'
                                  }`}
                                >
                                  <Star
                                    size={13}
                                    weight={selectedRating >= star ? 'Filled' : 'Outline'}
                                  />
                                  <span>{star}</span>
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCastVote(sub.uid, selectedRating)}
                              className="btn-primary w-full h-12 px-4 cursor-pointer"
                            >
                              {selectedRating} балл беру
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleCastVote(sub.uid)}
                            className="btn-primary w-full h-12 px-4 cursor-pointer"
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
            <div
              className={`rounded-lg bg-[#fcfcfc] border p-6 text-center space-y-2 ${
                (myDelta?.delta ?? 0) > 0
                  ? 'border-[#10a37f] animate-award-pop'
                  : 'border-[#e6e6e6]'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <span className="text-xs font-semibold text-[#676767]">
                  Осы сұрақ бойынша нәтиже
                </span>
                {wasExpertPick && (
                  <span className="rounded-full bg-[#0d0d0d] text-white px-2.5 py-0.5 text-[11px] font-semibold">
                    Сарапшы таңдауы
                  </span>
                )}
              </div>
              <div
                className={`text-3xl font-semibold ${
                  (myDelta?.delta ?? 0) > 0 ? 'text-[#10a37f]' : 'text-[#676767]'
                }`}
              >
                +{myDelta?.delta ?? 0} ұпай
              </div>
              <p className="text-xs text-[#424242]">{myDelta?.reason ?? ''}</p>
              <div className="pt-1 text-xs font-semibold text-[#0d0d0d]">
                Ағымдағы орын: #{myRank || 1} · Барлығы {me?.score ?? 0} ұпай
              </div>
            </div>

            <div className="rounded-xl bg-[#f4fbf8] border border-[#10a37f] p-5 space-y-2">
              <div className="text-xs font-semibold text-[#10a37f]">
                Эталон аударма · {currentQuestion.method}
              </div>
              <p className="text-lg font-semibold text-[#0d0d0d]">
                «
                {currentQuestion.round === 1
                  ? currentQuestion.options[currentQuestion.correctIndex].text
                  : currentQuestion.referenceAnswer}
                »
              </p>
              <p className="text-sm text-[#424242]">{currentQuestion.explanation}</p>
            </div>

            <p className="text-center text-xs text-[#676767]">
              Келесі кезең экранда автоматты түрде ашылады.
            </p>
          </div>
        )}

        {room.status === 'podium' && (
          <div className="space-y-4">
            <div
              className={`rounded-lg bg-[#fcfcfc] p-6 text-center space-y-5 animate-award-pop ${
                (myRank || 1) === 1
                  ? 'border-2 border-[#0d0d0d] award-shimmer'
                  : (myRank || 1) <= 3
                  ? 'border border-[#0d0d0d] award-shimmer'
                  : 'border border-[#e6e6e6]'
              }`}
            >
              <div
                className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center animate-medal-float ${
                  (myRank || 1) === 1
                    ? 'bg-[#0d0d0d] text-white'
                    : 'bg-[#f4f4f4] border border-[#e6e6e6] text-[#0d0d0d]'
                }`}
              >
                {(myRank || 1) <= 3 ? <Crown size={26} /> : <Award size={26} />}
              </div>

              <div className="space-y-1.5">
                <span className="inline-flex items-center rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                  {(myRank || 1) === 1
                    ? '1-орын · Ойын чемпионы'
                    : (myRank || 1) === 2
                    ? '2-орын · Күміс жүлдегер'
                    : (myRank || 1) === 3
                    ? '3-орын · Қола жүлдегер'
                    : `${myRank || 1}-орын · Белсенді қатысушы`}
                </span>
                <h2 className="text-2xl font-semibold text-[#0d0d0d] pt-1">
                  {me?.name ?? 'Ойыншы'}
                </h2>
                <p className="font-mono-code text-2xl font-semibold text-[#10a37f]">
                  {me?.score ?? 0} ұпай
                </p>
              </div>

              {myNominations.length > 0 && (
                <div className="space-y-2 text-left">
                  <div className="text-xs font-semibold text-[#676767] text-center">
                    Номинация марапаты
                  </div>
                  {myNominations.map((nom) => (
                    <div
                      key={nom.id}
                      className="rounded-xl bg-[#e8f3fe] border border-[#3a83f7] p-3.5 flex items-center gap-3 award-shimmer"
                    >
                      <Award size={20} className="text-[#0c274a] shrink-0" />
                      <div>
                        <div className="text-sm font-semibold text-[#0c274a]">{nom.title}</div>
                        <div className="text-xs text-[#2964aa]">{nom.metricLabel}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  celebrateAwardCeremony(myRank || 1, myNominations.length > 0)
                }
                className="btn-secondary w-full h-11 px-4 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Refresh size={15} />
                <span>Марапат әсерін қайталау</span>
              </button>
            </div>

            <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-5 space-y-2 text-left">
              <div className="text-xs font-semibold text-[#676767]">Қорытынды кесте</div>
              {playersList.slice(0, 5).map((p, idx) => (
                <div
                  key={p.uid}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm ${
                    p.uid === uid
                      ? 'bg-white border-2 border-[#0d0d0d] font-semibold'
                      : 'bg-[#f4f4f4] text-[#424242]'
                  }`}
                >
                  <span>
                    {idx + 1}. {p.name}
                  </span>
                  <span className="font-mono-code font-semibold text-[#0d0d0d]">
                    {p.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      <RulesOverlay open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
