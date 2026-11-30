import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  Bolt,
  BookOpen,
  Check,
  CheckCircle,
  Clock,
  Copy,
  Crown,
  Logout,
  Pause,
  Play,
  Qr,
  Refresh,
  SkipNext,
  Star,
  Trash,
  Users,
  VolumeCross,
  VolumeHigh,
} from 'reicon-react';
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
  startRoundIntro,
} from '../services/roomService';
import type { RoomData } from '../types/game';
import { celebrateAwardCeremony } from '../utils/celebration';
import { computeNominations, deterministicShuffle } from '../utils/scoring';
import { studioSound } from '../utils/sound';
import { countWords } from '../utils/wordCount';
import { RulesOverlay } from './RulesOverlay';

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
  const [rulesOpen, setRulesOpen] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const [phaseCountdownSec, setPhaseCountdownSec] = useState<number | null>(null);
  const lastSoundPhaseRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);
  const roomRef = useRef(room);
  roomRef.current = room;
  const autoAdvanceKeyRef = useRef<string>('');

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

  const onlinePlayers = useMemo(() => {
    const active = playersList.filter((p) => p.online);
    return active.length > 0 ? active : playersList;
  }, [playersList]);

  const allOnlineSubmitted =
    onlinePlayers.length > 0 &&
    onlinePlayers.every((p) => Boolean(submissionsMap[p.uid]));

  const eligibleVoters = useMemo(() => {
    return onlinePlayers.filter((p) =>
      validOpenSubmissions.some((s) => s.uid !== p.uid && s.isValidLength)
    );
  }, [onlinePlayers, validOpenSubmissions]);

  const allOnlineVoted =
    eligibleVoters.length > 0 &&
    eligibleVoters.every((p) => Boolean(votesMap[p.uid]));

  useEffect(() => {
    setAutoPaused(false);
    if (room.status === 'round_intro') {
      setPhaseCountdownSec(7);
    } else if (room.status === 'voting') {
      setPhaseCountdownSec(20);
    } else if (room.status === 'reveal') {
      setPhaseCountdownSec(currentQuestion.round === 1 ? 6 : 8);
    } else {
      setPhaseCountdownSec(null);
    }
  }, [room.status, qKey, currentQuestion.round]);

  useEffect(() => {
    if (
      room.status !== 'round_intro' &&
      room.status !== 'voting' &&
      room.status !== 'reveal'
    ) {
      return;
    }
    if (autoPaused) return;
    const interval = window.setInterval(() => {
      setPhaseCountdownSec((prev) => {
        if (prev === null || prev <= 0) return prev;
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [room.status, qKey, autoPaused]);

  useEffect(() => {
    if (room.status !== 'round_intro' || autoPaused) return;
    if (phaseCountdownSec !== 0) return;

    const phaseKey = `round_intro:${qKey}`;
    if (autoAdvanceKeyRef.current === phaseKey) return;
    autoAdvanceKeyRef.current = phaseKey;
    const latest = roomRef.current;
    if (latest.status === 'round_intro') {
      void runAction(() => startQuestion(roomCode, latest.flatIndex, getServerNow()));
    }
  }, [room.status, phaseCountdownSec, autoPaused, qKey, roomCode, getServerNow]);

  useEffect(() => {
    if (room.status !== 'question' || !room.timerEndsAt) return;
    if (!isExpired && !allOnlineSubmitted) return;

    const phaseKey = `question:${qKey}`;
    if (autoAdvanceKeyRef.current === phaseKey) return;

    const delayMs = isExpired ? 450 : 800;
    const timer = window.setTimeout(() => {
      if (autoAdvanceKeyRef.current === phaseKey) return;
      autoAdvanceKeyRef.current = phaseKey;
      const latest = roomRef.current;
      if (latest.status !== 'question') return;
      if (currentQuestion.round === 1) {
        void runAction(() => revealAndScore(roomCode, latest));
      } else {
        void runAction(() => moveToVoting(roomCode, latest));
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [room.status, room.timerEndsAt, isExpired, allOnlineSubmitted, qKey, currentQuestion.round, roomCode]);

  useEffect(() => {
    if (room.status !== 'voting' || currentQuestion.round === 1) return;
    if (!allOnlineVoted) return;

    const needsExpertCheck = currentQuestion.round === 3 || isTwoPlayerMode;
    if (needsExpertCheck && !expertPickUid) {
      setPhaseCountdownSec((prev) => (prev !== null && prev > 4 ? 4 : prev));
      return;
    }

    const phaseKey = `voting:${qKey}`;
    if (autoAdvanceKeyRef.current === phaseKey) return;

    const timer = window.setTimeout(() => {
      if (autoAdvanceKeyRef.current === phaseKey) return;
      autoAdvanceKeyRef.current = phaseKey;
      const latest = roomRef.current;
      if (latest.status !== 'voting') return;
      void runAction(() => revealAndScore(roomCode, latest));
    }, 800);

    return () => window.clearTimeout(timer);
  }, [room.status, currentQuestion.round, allOnlineVoted, isTwoPlayerMode, expertPickUid, qKey, roomCode]);

  useEffect(() => {
    if (room.status !== 'voting' || autoPaused) return;
    if (phaseCountdownSec !== 0) return;

    const phaseKey = `voting:${qKey}`;
    if (autoAdvanceKeyRef.current === phaseKey) return;
    autoAdvanceKeyRef.current = phaseKey;
    const latest = roomRef.current;
    if (latest.status === 'voting') {
      void runAction(() => revealAndScore(roomCode, latest));
    }
  }, [room.status, phaseCountdownSec, autoPaused, qKey, roomCode]);

  useEffect(() => {
    if (room.status !== 'reveal' || autoPaused) return;
    if (phaseCountdownSec !== 0) return;

    const phaseKey = `reveal:${qKey}`;
    if (autoAdvanceKeyRef.current === phaseKey) return;
    autoAdvanceKeyRef.current = phaseKey;
    const latest = roomRef.current;
    if (latest.status === 'reveal') {
      void runAction(() => advanceOrFinish(roomCode, latest, getServerNow()));
    }
  }, [room.status, phaseCountdownSec, autoPaused, qKey, roomCode, getServerNow]);

  useEffect(() => {
    if (
      room.status === 'question' &&
      remainingSec > 0 &&
      remainingSec <= 5 &&
      remainingSec !== lastTickSecRef.current
    ) {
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
      celebrateAwardCeremony(1, true);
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
    <div className="min-h-[100dvh] bg-white text-[#0d0d0d] flex flex-col">
      <header className="sticky top-0 z-20 h-14 border-b border-[#e6e6e6] bg-white">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#f4f4f4] border border-[#e6e6e6] flex items-center justify-center text-[#0d0d0d] shrink-0">
              <Bolt size={17} />
            </div>
            <span className="text-base font-semibold text-[#0d0d0d] shrink-0">5 секунд</span>
            <span className="rounded-full bg-[#f4f4f4] px-2.5 py-0.5 text-xs font-semibold text-[#424242] shrink-0">
              Жүргізуші
            </span>
            <span className="hidden md:inline text-xs text-[#676767] truncate">
              {room.status === 'lobby'
                ? 'Күту залы'
                : room.status === 'podium'
                ? 'Қорытынды'
                : `${currentQuestion.round}-раунд · ${room.flatIndex + 1} / ${QUESTIONS.length}`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="btn-secondary h-9 px-3 inline-flex items-center gap-1.5 cursor-pointer"
              title="Сілтемені көшіру"
            >
              <span className="text-xs text-[#676767]">Код:</span>
              <span className="font-mono-code text-sm font-semibold tracking-widest text-[#0d0d0d]">
                {roomCode}
              </span>
              {copied ? (
                <Check size={14} className="text-[#10a37f]" />
              ) : (
                <Copy size={14} className="text-[#676767]" />
              )}
            </button>

            <div className="h-9 px-3 rounded-full bg-[#fcfcfc] border border-[#e6e6e6] inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d0d0d]">
              <Users size={14} className="text-[#676767]" />
              <span>{playersList.length} / 10</span>
            </div>

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="btn-secondary h-9 px-3 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen size={14} />
              <span className="hidden sm:inline">Ереже</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="w-9 h-9 rounded-xl hover:bg-[#ececec] inline-flex items-center justify-center text-[#0d0d0d] transition-colors cursor-pointer"
              aria-label={muted ? 'Дыбысты қосу' : 'Дыбысты өшіру'}
            >
              {muted ? <VolumeCross size={17} /> : <VolumeHigh size={17} />}
            </button>

            <button
              type="button"
              onClick={onLeave}
              className="h-9 px-3 rounded-xl hover:bg-[#ececec] inline-flex items-center gap-1.5 text-sm font-medium text-[#676767] hover:text-[#0d0d0d] transition-colors cursor-pointer"
            >
              <Logout size={16} />
              <span className="hidden sm:inline">Шығу</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {actionError && (
          <div className="mb-6 rounded-lg bg-[#fff0f0] border border-[#ffe1e0] px-4 py-3 text-sm text-[#ba2623]">
            {actionError}
          </div>
        )}

        {room.status === 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 text-center space-y-5">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#676767]">
                  <Qr size={14} />
                  <span>QR-код немесе бөлме коды</span>
                </div>
                <div className="font-mono-code text-5xl font-semibold tracking-[0.22em] text-[#0d0d0d] py-1">
                  {roomCode}
                </div>
              </div>

              <div className="inline-block p-3 rounded-lg bg-white border border-[#e6e6e6]">
                <QRCodeSVG
                  value={joinUrl}
                  size={196}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0d0d0d"
                />
              </div>

              <p className="text-xs text-[#676767]">
                Телефон камерасымен сканерлеген студент бөлмеге бірден кіреді.
              </p>

              <button
                type="button"
                onClick={handleCopyInvite}
                className="btn-secondary w-full h-10 px-4 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check size={15} className="text-[#10a37f]" />
                    <span className="text-[#10a37f]">Сілтеме көшірілді</span>
                  </>
                ) : (
                  <>
                    <Copy size={15} className="text-[#676767]" />
                    <span className="truncate">{joinUrl}</span>
                  </>
                )}
              </button>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
                <div>
                  <h2 className="text-xl font-semibold text-[#0d0d0d]">
                    Қосылған ойыншылар ({playersList.length} / 10)
                  </h2>
                  <p className="text-sm text-[#676767] mt-0.5">
                    2 ойыншы болса, 1–5 бағалау режимі автоматты іске қосылады.
                  </p>
                </div>

                {playersList.length === 0 ? (
                  <div className="rounded-xl bg-[#f4f4f4] p-8 text-center text-sm text-[#676767]">
                    Студенттер QR-кодты сканерлеп немесе {roomCode} кодын теріп кіруін күтудеміз...
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {playersList.map((player) => (
                      <div
                        key={player.uid}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#f4f4f4] px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              player.online ? 'bg-[#10a37f]' : 'bg-[#b4b4b4]'
                            }`}
                          />
                          <span className="text-sm font-medium text-[#0d0d0d] truncate">
                            {player.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => runAction(() => removePlayer(roomCode, player.uid))}
                          className="text-[#676767] hover:text-[#ff002a] transition-colors p-1 cursor-pointer"
                          title="Ойыншыны алып тастау"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#e6e6e6] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <span className="text-xs text-[#676767]">
                    10 тапсырма · 3 кезең · RU → KZ және EN → KZ
                  </span>
                  <button
                    type="button"
                    disabled={actionBusy || playersList.length === 0}
                    onClick={() => runAction(() => startRoundIntro(roomCode, 0))}
                    className="btn-primary h-11 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play size={15} />
                    <span>Ойынды бастау</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#f4f4f4] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {[1, 2, 3].map((r) => {
                  const m = ROUND_META[r as 1 | 2 | 3];
                  return (
                    <div key={r} className="space-y-1">
                      <div className="font-semibold text-[#0d0d0d]">
                        {r}. {m.title}
                      </div>
                      <div className="text-[#676767]">{m.mechanics}</div>
                      <div className="font-mono-code font-medium text-[#0d0d0d]">
                        {m.durationSec} сек
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {room.status === 'round_intro' && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#0d0d0d] text-white px-3 py-1 text-xs font-semibold">
                  {currentQuestion.round}-раунд нұсқаулығы
                </span>
                <span className="rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#424242]">
                  {roundMeta.syllabus}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-white border border-[#d9d9d9] px-3 py-1 font-mono-code font-semibold text-[#0d0d0d]">
                  {roundMeta.durationSec} сек
                </span>
                {roundMeta.wordLimit && (
                  <span className="rounded-full bg-[#e8f3fe] px-3 py-1 font-semibold text-[#0c274a]">
                    Макс. {roundMeta.wordLimit} сөз
                  </span>
                )}
                {roundMeta.multiplier > 1 && (
                  <span className="rounded-full bg-[#ab68ff]/15 px-3 py-1 font-semibold text-[#0d0d0d]">
                    x{roundMeta.multiplier} ұпай
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#0d0d0d]">
                {roundMeta.title} — {roundMeta.subtitle}
              </h2>
              <p className="text-sm text-[#676767]">{roundMeta.mechanics}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {roundMeta.howToPlay.map((step, idx) => (
                <div key={idx} className="rounded-xl bg-[#f4f4f4] p-4 space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#0d0d0d] text-white text-xs font-semibold inline-flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <p className="text-sm text-[#0d0d0d] leading-relaxed">{step}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#e8f3fe] px-4 py-3 text-sm text-[#0c274a]">
              <span className="font-semibold">Ұпай есептеу: </span>
              {roundMeta.scoringRule}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#e6e6e6]">
              <div className="w-full h-1.5 rounded-full bg-[#ececec] overflow-hidden">
                <div
                  className="h-full bg-[#0d0d0d] transition-all duration-500"
                  style={{ width: `${Math.round(((phaseCountdownSec ?? 0) / 7) * 100)}%` }}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <span className="text-xs text-[#676767]">
                  {autoPaused
                    ? 'Нұсқаулық кідіртілді — түсіндіріп болған соң бастаңыз.'
                    : `Бірінші сұрақ ${phaseCountdownSec ?? 0} секундта автоматты ашылады...`}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAutoPaused((p) => !p)}
                    className="btn-secondary h-11 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {autoPaused ? <Play size={15} /> : <Pause size={15} />}
                    <span>{autoPaused ? 'Жалғастыру' : 'Кідірту'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      runAction(() => startQuestion(roomCode, room.flatIndex, getServerNow()))
                    }
                    className="btn-primary h-11 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      Қазір бастау
                      {!autoPaused && phaseCountdownSec !== null
                        ? ` (${phaseCountdownSec} сек)`
                        : ''}
                    </span>
                    <SkipNext size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {room.status === 'question' && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                  {currentQuestion.round}-раунд: {roundMeta.title}
                </span>
                <span className="rounded-full bg-white border border-[#e6e6e6] px-3 py-1 text-xs font-semibold text-[#424242]">
                  {currentQuestion.languagePair}
                </span>
                {currentQuestion.round === 3 && (
                  <span className="rounded-full bg-[#ab68ff]/15 px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                    x2 ҰПАЙ
                  </span>
                )}
                {currentQuestion.round !== 1 && (
                  <span className="rounded-full bg-[#e8f3fe] px-3 py-1 text-xs font-semibold text-[#0c274a]">
                    Лимит: макс. {currentQuestion.wordLimit} сөз
                  </span>
                )}
              </div>

              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono-code text-base font-semibold border ${
                  remainingSec <= 5
                    ? 'bg-[#fff0f0] border-[#ff002a] text-[#ff002a]'
                    : 'bg-white border-[#d9d9d9] text-[#0d0d0d]'
                }`}
              >
                <Clock size={16} />
                <span>{remainingSec} сек</span>
              </div>
            </div>

            <div className="w-full h-1.5 rounded-full bg-[#ececec] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  remainingSec <= 5 ? 'bg-[#ff002a]' : 'bg-[#0d0d0d]'
                }`}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>

            <div className="rounded-xl bg-[#e8f3fe] px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#0c274a]">
              <BookOpen size={16} className="shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Ойын шарты: </span>
                <span>{roundMeta.liveQuestionTipHost}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#f4f4f4] p-6 sm:p-8 space-y-3">
              <div className="text-xs font-semibold text-[#676767]">Түпнұсқа сөйлем</div>
              <p className="text-xl sm:text-[1.75rem] sm:leading-[2.25rem] font-semibold text-[#0d0d0d]">
                «{currentQuestion.sourceText}»
              </p>
              {currentQuestion.round === 3 && currentQuestion.requiredFact && (
                <div className="pt-1">
                  <span className="inline-flex items-center rounded-full bg-[#e8f3fe] px-3 py-1 text-xs font-semibold text-[#0c274a]">
                    Міндетті факт: {currentQuestion.requiredFact}
                  </span>
                </div>
              )}
            </div>

            {currentQuestion.round === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {currentQuestion.options.map((opt, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-white border border-[#e6e6e6] p-4 flex items-start gap-3"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#0d0d0d] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-base text-[#0d0d0d]">{opt.text}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-4 border-t border-[#e6e6e6]">
              <div className="flex items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#f4f4f4] px-3.5 py-1.5 text-xs font-semibold text-[#0d0d0d]">
                  <CheckCircle size={15} className="text-[#10a37f]" />
                  <span>
                    Жіберілді: {submittedCount} / {playersList.length}
                  </span>
                </span>
                {allOnlineSubmitted ? (
                  <span className="text-xs font-semibold text-[#10a37f]">
                    Барлығы жауап берді — автоматты түрде ашылуда...
                  </span>
                ) : isExpired ? (
                  <span className="text-xs font-semibold text-[#ba2623]">
                    Уақыт аяқталды — автоматты түрде ашылуда...
                  </span>
                ) : null}
              </div>

              {currentQuestion.round === 1 ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runAction(() => revealAndScore(roomCode, room))}
                  className="btn-primary h-11 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Жауапты ашу</span>
                  <SkipNext size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runAction(() => moveToVoting(roomCode, room))}
                  className="btn-primary h-11 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {validOpenSubmissions.filter((s) => s.isValidLength).length > 1
                      ? 'Анонимді дауыс беруге өту'
                      : 'Эталонды көрсету'}
                  </span>
                  <SkipNext size={16} />
                </button>
              )}
            </div>
          </div>
        )}

        {room.status === 'voting' && currentQuestion.round !== 1 && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[#676767]">
                  {isTwoPlayerMode
                    ? '2 ойыншы режимі · 1–5 бағалау + Сарапшы таңдауы'
                    : 'Жасырын дауыс беру кезеңі'}
                </span>
                <h2 className="text-2xl font-semibold text-[#0d0d0d] mt-0.5">
                  Ең дәл әрі ықшам аударманы таңдаңыз
                </h2>
              </div>
              <span className="rounded-full bg-[#f4f4f4] px-3.5 py-1.5 text-xs font-semibold text-[#0d0d0d]">
                Дауыс берілді: {votesCastCount} / {expectedVotersCount}
              </span>
            </div>

            <div className="rounded-xl bg-[#e8f3fe] px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#0c274a]">
              <BookOpen size={16} className="shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Дауыс беру шарты: </span>
                <span>
                  {isTwoPlayerMode
                    ? '2 ойыншы режимі: әркім қарсыласының аудармасын 1–5 шкаламен бағалайды (өз жауабына дауыс беру бұғатталған). Жүргізуші Сарапшы таңдауын қоса алады.'
                    : 'Барлық жауап авторы жасырын көрсетіледі. Әр ойыншы мағынаны ең дәл әрі ықшам жеткізген бөтен нұсқаға 1 дауыс береді.'}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#f4f4f4] px-5 py-4 text-sm text-[#424242]">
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
                    className={`rounded-xl p-5 flex flex-col justify-between gap-4 border transition-colors ${
                      isExpertPick
                        ? 'bg-[#e8f3fe] border-[#3a83f7]'
                        : 'bg-[#f4f4f4] border-transparent'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#676767]">
                          Нұсқа #{idx + 1} (Авторы жасырын)
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono-code text-xs font-semibold ${
                            sub.isValidLength
                              ? 'bg-white text-[#0d0d0d] border border-[#e6e6e6]'
                              : 'bg-[#fff0f0] text-[#ba2623]'
                          }`}
                        >
                          {sub.wordCount} / {currentQuestion.wordLimit} сөз
                        </span>
                      </div>
                      <p className="text-base font-medium text-[#0d0d0d]">«{sub.text}»</p>
                    </div>

                    {canExpertPick && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            setExpertPick(roomCode, qKey, isExpertPick ? null : sub.uid)
                          )
                        }
                        className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isExpertPick
                            ? 'bg-[#0d0d0d] text-white'
                            : 'bg-white border border-[#d9d9d9] text-[#0d0d0d] hover:bg-[#f9f9f9]'
                        }`}
                      >
                        <Star size={14} weight={isExpertPick ? 'Filled' : 'Outline'} />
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

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-[#e6e6e6]">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#676767]">
                <span className="rounded-full bg-[#f4f4f4] px-3 py-1 font-mono-code font-semibold text-[#0d0d0d]">
                  {autoPaused
                    ? 'Кідіртілді'
                    : `Автоматты ашылу: ${phaseCountdownSec ?? 0} сек`}
                </span>
                <span>
                  {allOnlineVoted && (currentQuestion.round === 3 || isTwoPlayerMode) && !expertPickUid
                    ? 'Барлығы дауыс берді — Сарапшы таңдауын белгілеңіз немесе күтіңіз.'
                    : currentQuestion.round === 3
                    ? '3-раундта жүргізушінің «Сарапшы таңдауы» +150 бонус береді.'
                    : 'Барлығы дауыс бергенде немесе уақыт біткенде нәтиже автоматты ашылады.'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoPaused((p) => !p)}
                  className="btn-secondary h-11 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {autoPaused ? <Play size={15} /> : <Pause size={15} />}
                  <span>{autoPaused ? 'Жалғастыру' : 'Кідірту'}</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runAction(() => revealAndScore(roomCode, room))}
                  className="btn-primary h-11 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Нәтижені ашу</span>
                  <SkipNext size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {room.status === 'reveal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {currentQuestion.round === 1 ? (
                <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#10a37f]">
                      1-раунд талдауы · {currentQuestion.method}
                    </span>
                    <h2 className="text-xl font-semibold text-[#0d0d0d]">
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
                          className={`rounded-xl p-4 border space-y-1.5 ${
                            isCorrect
                              ? 'bg-[#f4fbf8] border-[#10a37f]'
                              : 'bg-[#f4f4f4] border-transparent'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center ${
                                  isCorrect
                                    ? 'bg-[#10a37f] text-white'
                                    : 'bg-white border border-[#d9d9d9] text-[#424242]'
                                }`}
                              >
                                {OPTION_LETTERS[idx]}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  isCorrect ? 'text-[#10a37f]' : 'text-[#676767]'
                                }`}
                              >
                                {opt.categoryLabel}
                              </span>
                            </div>
                            <span className="text-xs font-medium text-[#676767]">
                              {voters.length} ойыншы
                            </span>
                          </div>
                          <p className="text-base text-[#0d0d0d]">{opt.text}</p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl bg-[#f4f4f4] p-4 text-sm text-[#424242]">
                    <span className="font-semibold text-[#0d0d0d]">Түсіндірме: </span>
                    {currentQuestion.explanation}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
                  <div className="rounded-xl bg-[#f4fbf8] border border-[#10a37f] p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#10a37f]">
                        Эталон аударма ({countWords(currentQuestion.referenceAnswer)} сөз)
                      </span>
                      <span className="rounded-full bg-white border border-[#e6e6e6] px-2.5 py-0.5 text-xs font-semibold text-[#0d0d0d]">
                        {currentQuestion.method}
                      </span>
                    </div>
                    <p className="text-xl font-semibold text-[#0d0d0d]">
                      «{currentQuestion.referenceAnswer}»
                    </p>
                    <p className="text-sm text-[#424242]">{currentQuestion.explanation}</p>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-[#676767]">
                      Қатысушылардың аудармалары
                    </h3>
                    {validOpenSubmissions.length === 0 ? (
                      <div className="rounded-xl bg-[#f4f4f4] p-5 text-sm text-[#676767]">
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
                            className={`rounded-xl p-4 border space-y-1.5 ${
                              isExpert
                                ? 'bg-[#e8f3fe] border-[#3a83f7]'
                                : 'bg-[#f4f4f4] border-transparent'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-[#0d0d0d]">
                                  {author?.name ?? 'Ойыншы'}
                                </span>
                                {isExpert && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0d0d0d] text-white px-2.5 py-0.5 text-[11px] font-semibold">
                                    <Star size={11} weight="Filled" />
                                    Сарапшы таңдауы
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono-code text-[#676767]">
                                  {sub.wordCount} сөз
                                </span>
                                {isTwoPlayerMode && receivedVotes[0]?.rating ? (
                                  <span className="rounded-full bg-white border border-[#e6e6e6] px-2.5 py-0.5 font-medium text-[#0d0d0d]">
                                    Баға: {receivedVotes[0].rating}/5
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-white border border-[#e6e6e6] px-2.5 py-0.5 font-medium text-[#0d0d0d]">
                                    {receivedVotes.length} дауыс
                                  </span>
                                )}
                                <span className="font-mono-code font-semibold text-[#10a37f]">
                                  +{delta}
                                </span>
                              </div>
                            </div>
                            <p className="text-base text-[#0d0d0d]">«{sub.text}»</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#0d0d0d]">
                  Көшбасшылар кестесі
                </h3>
                <span className="text-xs text-[#676767]">
                  {room.flatIndex + 1} / {QUESTIONS.length}
                </span>
              </div>

              <div className="space-y-2">
                {playersList.slice(0, 6).map((p, index) => {
                  const delta = deltasMap[p.uid]?.delta ?? 0;
                  return (
                    <div
                      key={p.uid}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#f4f4f4] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-white border border-[#e6e6e6] text-xs font-semibold text-[#424242] flex items-center justify-center shrink-0">
                          {index + 1}
                        </span>
                        <span className="text-sm font-medium text-[#0d0d0d] truncate">
                          {p.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {delta > 0 && (
                          <span className="text-xs font-semibold text-[#10a37f]">
                            +{delta}
                          </span>
                        )}
                        <span className="font-mono-code font-semibold text-sm text-[#0d0d0d]">
                          {p.score}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6]">
                <div className="w-full h-1 rounded-full bg-[#ececec] overflow-hidden">
                  <div
                    className="h-full bg-[#0d0d0d] transition-all duration-500"
                    style={{
                      width: `${Math.round(
                        ((phaseCountdownSec ?? 0) / (currentQuestion.round === 1 ? 6 : 8)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runAction(() => advanceOrFinish(roomCode, room, getServerNow()))}
                  className="btn-primary w-full h-11 px-5 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {room.flatIndex + 1 >= QUESTIONS.length
                      ? 'Қорытынды подиумға өту'
                      : 'Келесі сұрақ'}
                    {!autoPaused && phaseCountdownSec !== null ? ` (${phaseCountdownSec} сек)` : ''}
                  </span>
                  <SkipNext size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setAutoPaused((p) => !p)}
                  className="btn-secondary w-full h-10 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {autoPaused ? <Play size={14} /> : <Pause size={14} />}
                  <span>
                    {autoPaused ? 'Автоматты өтуді жалғастыру' : 'Талқылау үшін кідірту'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {room.status === 'podium' && (
          <div className="rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 sm:p-10 text-center space-y-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                <Crown size={15} />
                <span>ОЙЫН АЯҚТАЛДЫ · ПОДИУМ</span>
              </div>
              <h2 className="text-3xl font-semibold text-[#0d0d0d]">
                Жеңімпаздар мен номинациялар
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end max-w-3xl mx-auto">
              {[topThree[1], topThree[0], topThree[2]].map((player, visualIdx) => {
                const place = visualIdx === 0 ? 2 : visualIdx === 1 ? 1 : 3;
                if (!player) {
                  return <div key={place} className="hidden sm:block" />;
                }
                const boxClass =
                  place === 1
                    ? 'sm:py-8 bg-white border-2 border-[#0d0d0d] award-shimmer'
                    : 'sm:py-5 bg-[#f4f4f4] border border-[#e6e6e6]';
                const delayStyle =
                  place === 1
                    ? { animationDelay: '0.25s' }
                    : place === 2
                    ? { animationDelay: '0.1s' }
                    : { animationDelay: '0.4s' };
                return (
                  <div
                    key={player.uid}
                    style={delayStyle}
                    className={`rounded-xl p-5 space-y-2 animate-podium-rise ${boxClass}`}
                  >
                    {place === 1 && (
                      <div className="w-10 h-10 mx-auto rounded-full bg-[#0d0d0d] text-white flex items-center justify-center animate-medal-float">
                        <Crown size={18} />
                      </div>
                    )}
                    <div className="text-xs font-semibold text-[#676767]">
                      {place === 1
                        ? '1-орын · Чемпион'
                        : place === 2
                        ? '2-орын · Күміс'
                        : '3-орын · Қола'}
                    </div>
                    <div className="text-lg font-semibold text-[#0d0d0d] truncate">
                      {player.name}
                    </div>
                    <div className="font-mono-code text-2xl font-semibold text-[#10a37f]">
                      {player.score} ұпай
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
              {nominations.map((nom, idx) => (
                <div
                  key={nom.id}
                  style={{ animationDelay: `${0.15 * (idx + 1)}s` }}
                  className="rounded-xl bg-[#f4f4f4] p-5 space-y-1.5 animate-award-pop award-shimmer"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#424242]">
                    <Award size={15} />
                    <span>{nom.title}</span>
                  </div>
                  <div className="text-lg font-semibold text-[#0d0d0d]">
                    {nom.winnerName ?? 'Анықталмады'}
                  </div>
                  <div className="text-xs font-semibold text-[#10a37f]">{nom.metricLabel}</div>
                  <p className="text-xs text-[#676767]">{nom.subtitle}</p>
                </div>
              ))}
            </div>

            <div className="max-w-2xl mx-auto text-left space-y-2">
              <h3 className="text-xs font-semibold text-[#676767]">Толық рейтинг</h3>
              {playersList.map((p, idx) => (
                <div
                  key={p.uid}
                  className="flex items-center justify-between rounded-xl bg-[#f4f4f4] px-4 py-2.5 text-sm"
                >
                  <span className="font-medium text-[#0d0d0d]">
                    {idx + 1}. {p.name}
                  </span>
                  <span className="font-mono-code font-semibold text-[#0d0d0d]">{p.score}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => celebrateAwardCeremony(1, true)}
                className="btn-secondary h-11 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Award size={16} />
                <span>Құттықтау эффектісін қайталау</span>
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => runAction(() => resetRoomToLobby(roomCode, room))}
                className="btn-primary h-11 px-7 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Refresh size={16} />
                <span>Дәл осы құраммен қайта ойнау</span>
              </button>
            </div>
          </div>
        )}
      </main>
      <RulesOverlay open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
