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
  Trash,
  Users,
  VolumeCross,
  VolumeHigh,
} from 'reicon-react';
import { QUESTIONS, ROUND_META, getQuestionKey } from '../data/questions';
import { useCountdown } from '../hooks/useServerClock';
import {
  advanceOrFinish,
  removePlayer,
  resetRoomToLobby,
  revealAndScore,
  startQuestion,
  startRoundIntro,
} from '../services/roomService';
import type { RoomData } from '../types/game';
import { celebrateAwardCeremony } from '../utils/celebration';
import { computeNominations } from '../utils/scoring';
import { studioSound } from '../utils/sound';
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

  const onlinePlayers = useMemo(() => {
    const active = playersList.filter((p) => p.online);
    return active.length > 0 ? active : playersList;
  }, [playersList]);

  const allOnlineSubmitted =
    onlinePlayers.length > 0 &&
    onlinePlayers.every((p) => Boolean(submissionsMap[p.uid]));

  const revealDurationSec = currentQuestion.round === 1 ? 10 : 12;

  useEffect(() => {
    setAutoPaused(false);
    if (room.status === 'lobby') {
      autoAdvanceKeyRef.current = '';
      setPhaseCountdownSec(null);
    } else if (room.status === 'round_intro') {
      setPhaseCountdownSec(10);
    } else if (room.status === 'reveal') {
      setPhaseCountdownSec(currentQuestion.round === 1 ? 10 : 12);
    } else {
      setPhaseCountdownSec(null);
    }
  }, [room.status, qKey, currentQuestion.round]);

  useEffect(() => {
    if (room.status !== 'round_intro' && room.status !== 'reveal') return;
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

    const delayMs = isExpired ? 700 : 1200;
    const timer = window.setTimeout(() => {
      if (autoAdvanceKeyRef.current === phaseKey) return;
      autoAdvanceKeyRef.current = phaseKey;
      const latest = roomRef.current;
      if (latest.status !== 'question') return;
      void runAction(() => revealAndScore(roomCode, latest));
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [room.status, room.timerEndsAt, isExpired, allOnlineSubmitted, qKey, roomCode]);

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
              <span>{playersList.length} / 15</span>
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
                    Қосылған ойыншылар ({playersList.length} / 15)
                  </h2>
                  <p className="text-sm text-[#676767] mt-0.5">
                    «Ойынды бастау» басқан соң бүкіл ойын автоматты түрде жүреді.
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
                    10 тапсырма · 3 кезең · Қолмен жазу жоқ (тек таңдау)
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
                        {m.durationSec} сек · {m.optionCount} нұсқа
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
                <span className="rounded-full bg-[#e8f3fe] px-3 py-1 font-semibold text-[#0c274a]">
                  {roundMeta.optionCount} нұсқа
                </span>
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
                  style={{ width: `${Math.round(((phaseCountdownSec ?? 0) / 10) * 100)}%` }}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <span className="text-sm font-medium text-[#0d0d0d]">
                  {autoPaused
                    ? 'Нұсқаулық кідіртілді'
                    : `Бірінші сұрақ ${phaseCountdownSec ?? 0} секундта автоматты ашылады...`}
                </span>
                <button
                  type="button"
                  onClick={() => setAutoPaused((p) => !p)}
                  className="btn-secondary h-10 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {autoPaused ? <Play size={14} /> : <Pause size={14} />}
                  <span>{autoPaused ? 'Жалғастыру' : 'Кідірту'}</span>
                </button>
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
                <span className="rounded-full bg-[#e8f3fe] px-3 py-1 text-xs font-semibold text-[#0c274a]">
                  {currentQuestion.options.length} нұсқа
                </span>
                {currentQuestion.round === 3 && (
                  <span className="rounded-full bg-[#ab68ff]/15 px-3 py-1 text-xs font-semibold text-[#0d0d0d]">
                    x2 ҰПАЙ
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#e6e6e6]">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#f4f4f4] px-3.5 py-1.5 text-xs font-semibold text-[#0d0d0d]">
                <CheckCircle size={15} className="text-[#10a37f]" />
                <span>
                  Таңдады: {submittedCount} / {playersList.length}
                </span>
              </span>
              {allOnlineSubmitted ? (
                <span className="text-xs font-semibold text-[#10a37f]">
                  Барлығы таңдады — жауап автоматты ашылуда...
                </span>
              ) : isExpired ? (
                <span className="text-xs font-semibold text-[#ba2623]">
                  Уақыт аяқталды — жауап автоматты ашылуда...
                </span>
              ) : (
                <span className="text-xs text-[#676767]">
                  Барлығы таңдағанда немесе таймер біткенде нәтиже өзі ашылады
                </span>
              )}
            </div>
          </div>
        )}

        {room.status === 'reveal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-5">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-[#10a37f]">
                  {currentQuestion.round}-раунд талдауы · {currentQuestion.method}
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

              <div className="space-y-3 pt-3 border-t border-[#e6e6e6]">
                <div className="w-full h-1.5 rounded-full bg-[#ececec] overflow-hidden">
                  <div
                    className="h-full bg-[#0d0d0d] transition-all duration-500"
                    style={{
                      width: `${Math.round(
                        ((phaseCountdownSec ?? 0) / revealDurationSec) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-center text-xs font-medium text-[#0d0d0d]">
                  {autoPaused
                    ? 'Талқылау үшін кідіртілді'
                    : room.flatIndex + 1 >= QUESTIONS.length
                    ? `Қорытынды подиум ${phaseCountdownSec ?? 0} секундта автоматты ашылады...`
                    : `Келесі сұрақ ${phaseCountdownSec ?? 0} секундта автоматты ашылады...`}
                </div>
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
