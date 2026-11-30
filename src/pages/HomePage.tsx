import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Clock,
  Layers,
  MonitorPlay,
  Radio,
  Scissors,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { ROUND_META } from '../data/questions';
import { normalizeRoomCode } from '../utils/roomCode';

interface HomePageProps {
  initialRoomCode: string;
  initialName: string;
  busy: boolean;
  error: string | null;
  onJoinRoom: (code: string, name: string) => Promise<void>;
  onCreateRoom: () => Promise<void>;
}

export function HomePage({
  initialRoomCode,
  initialName,
  busy,
  error,
  onJoinRoom,
  onCreateRoom,
}: HomePageProps) {
  const [roomCode, setRoomCode] = useState(normalizeRoomCode(initialRoomCode));
  const [playerName, setPlayerName] = useState(initialName);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    await onJoinRoom(roomCode, playerName);
  };

  const roundCards = [
    {
      meta: ROUND_META[1],
      icon: Scissors,
      accent: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    },
    {
      meta: ROUND_META[2],
      icon: Layers,
      accent: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10',
    },
    {
      meta: ROUND_META[3],
      icon: Radio,
      accent: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <header className="flex items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400 shadow-lg shadow-sky-500/10">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-xl tracking-tight text-white">
                5 СЕКУНД
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                Дәріс №11
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              Аударма компрессиясы мен компенсациясы бойынша онлайн блиц-ойын
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-full">
          <Users className="w-4 h-4 text-sky-400" />
          <span>2–10 ойыншы · Тіркеусіз</span>
        </div>
      </header>

      <main className="py-8 sm:py-10 space-y-10">
        <section className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-400/25 text-indigo-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Jackbox / Kahoot форматы · RU → KZ және EN → KZ</span>
          </div>
          <h1 className="font-display font-black text-3xl sm:text-5xl tracking-tight text-white leading-tight">
            Мағынаны жоғалтпай, <span className="text-sky-400">артық сөзді кес</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Блиц-шешім қабылдауға 15–30 секунд, ал жауап нұсқаларында нақты сөз лимиті.
            1 жүргізуші экранда басқарады, студенттер бөлме кодымен телефоннан кіреді.
          </p>
        </section>

        {error && (
          <div className="max-w-3xl mx-auto rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 text-center">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl bg-[#162032]/90 border border-slate-700/70 p-6 sm:p-8 shadow-2xl shadow-slate-950/50 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Ойыншылар үшін
              </span>
              <h2 className="font-display font-bold text-2xl text-white">
                Бөлмеге қосылу
              </h2>
              <p className="text-sm text-slate-400">
                Экрандағы 4 таңбалы кодты енгізіп, есіміңізді жазыңыз.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor="room-code"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Бөлме коды
                </label>
                <input
                  id="room-code"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="KZ42"
                  value={roomCode}
                  onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                  className="w-full font-mono-code text-2xl font-bold tracking-[0.28em] uppercase text-center rounded-2xl bg-[#0B1120] border border-slate-700 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 px-4 py-3.5 text-white placeholder:text-slate-600 outline-none transition"
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="player-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Сіздің есіміңіз
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={24}
                  placeholder="Мысалы: Айгерім"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full rounded-2xl bg-[#0B1120] border border-slate-700 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 px-4 py-4 text-base text-white placeholder:text-slate-600 outline-none transition"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || roomCode.length !== 4 || playerName.trim().length < 2}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-bold text-base py-4 px-6 transition cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-sky-500/20"
            >
              <span>{busy ? 'Қосылуда...' : 'Ойынға кіру'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>

          <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#162032] to-[#11192b] border border-indigo-500/30 p-6 sm:p-8 shadow-2xl shadow-slate-950/50 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
                <MonitorPlay className="w-6 h-6" />
              </div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-indigo-300">
                Оқытушы / Жүргізуші
              </span>
              <h2 className="font-display font-bold text-2xl text-white">
                Жаңа бөлме ашу
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Ортақ экранға не проекторға қосып, ойын кезеңдерін, таймерді және
                «Сарапшы таңдауын» басқарыңыз.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2.5">
                <span>Ұзақтығы</span>
                <span className="font-semibold text-slate-200">10–15 мин · 10 сұрақ</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onCreateRoom}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 disabled:bg-slate-700 disabled:text-slate-400 text-white font-display font-bold text-base py-4 px-6 transition cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
              >
                <MonitorPlay className="w-5 h-5" />
                <span>{busy ? 'Бөлме жасалуда...' : 'Бөлме ашу (Host)'}</span>
              </button>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-400">
              Ойын құрылымы — 3 кезең
            </h3>
            <span className="text-xs text-slate-500">Барлығы: 10 тапсырма</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roundCards.map(({ meta, icon: Icon, accent }) => (
              <div
                key={meta.round}
                className="rounded-2xl bg-[#162032]/70 border border-slate-800 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border ${accent}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {meta.round}-раунд
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono-code text-slate-400">
                    <Clock className="w-3.5 h-3.5" />
                    {meta.durationSec} сек
                  </span>
                </div>
                <div>
                  <h4 className="font-display font-bold text-base text-white">
                    {meta.title}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">{meta.mechanics}</p>
                </div>
                <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                  Силлабус: <span className="text-slate-300">{meta.syllabus}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>«5 секунд» · Синхронды және ауызша аударма практикумы</span>
        <span>Firebase Realtime Database арқылы нақты уақытта синхрондалады</span>
      </footer>
    </div>
  );
}
