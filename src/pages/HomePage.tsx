import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bolt,
  Clock,
  Layers,
  Monitor,
  Play,
  Radio,
  Scissors,
  Users,
} from 'reicon-react';
import { ROUND_META } from '../data/questions';
import { normalizeRoomCode } from '../utils/roomCode';

interface HomePageProps {
  initialRoomCode: string;
  initialName: string;
  busy: boolean;
  error: string | null;
  onJoinRoom: (code: string, name: string) => Promise<void>;
  onCreateRoom: () => Promise<void>;
  onStartSolo: () => void;
}

export function HomePage({
  initialRoomCode,
  initialName,
  busy,
  error,
  onJoinRoom,
  onCreateRoom,
  onStartSolo,
}: HomePageProps) {
  const [roomCode, setRoomCode] = useState(normalizeRoomCode(initialRoomCode));
  const [playerName, setPlayerName] = useState(initialName);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    await onJoinRoom(roomCode, playerName);
  };

  const roundCards = [
    { meta: ROUND_META[1], icon: Scissors },
    { meta: ROUND_META[2], icon: Layers },
    { meta: ROUND_META[3], icon: Radio },
  ];

  return (
    <div className="min-h-[100dvh] bg-white text-[#0d0d0d] flex flex-col">
      <header className="sticky top-0 z-20 h-14 border-b border-[#e6e6e6] bg-white">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#f4f4f4] border border-[#e6e6e6] flex items-center justify-center text-[#0d0d0d]">
              <Bolt size={18} />
            </div>
            <span className="text-base font-semibold tracking-tight text-[#0d0d0d]">
              5 секунд
            </span>
            <span className="rounded-full bg-[#fcfcfc] border border-[#e6e6e6] px-2.5 py-0.5 text-xs font-semibold text-[#676767]">
              Дәріс №11
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-[#676767]">
            <Users size={15} className="text-[#676767]" />
            <span>2–10 ойыншы · Тіркеусіз</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 sm:space-y-10">
        <section className="max-w-2xl mx-auto text-center space-y-2.5 sm:space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#f4f4f4] px-3 py-1 text-xs font-semibold text-[#424242]">
            <span>Синхронды аударма практикумы · RU → KZ және EN → KZ</span>
          </div>
          <h1 className="text-2xl sm:text-[2.25rem] sm:leading-[2.5rem] font-semibold tracking-tight text-[#0d0d0d]">
            Мағынаны жоғалтпай, артық сөзді кес
          </h1>
          <p className="text-sm sm:text-base leading-6 sm:leading-[1.625rem] text-[#676767]">
            Компрессия түрлері мен компенсацияны жаттықтыратын нақты уақыттағы
            ойын. Қолмен жазу жоқ — 2 немесе 4 нұсқаның бірін жылдам таңдаңыз.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartSolo}
              className="btn-primary w-full sm:w-auto h-12 px-7 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play size={16} />
              <span>Тестті бастау (Жалғыз ойнау)</span>
            </button>
          </div>
        </section>

        {error && (
          <div className="max-w-3xl mx-auto rounded-lg bg-[#fff0f0] border border-[#ffe1e0] px-4 py-3 text-sm text-[#ba2623] text-center">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[#676767]">
                Ойыншылар үшін
              </span>
              <h2 className="text-2xl leading-7 font-semibold text-[#0d0d0d]">
                Бөлмеге қосылу
              </h2>
              <p className="text-sm text-[#676767]">
                Экрандағы 4 таңбалы кодты енгізіп, есіміңізді жазыңыз.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="room-code"
                  className="block text-sm font-medium text-[#0d0d0d]"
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
                  className="input-chatgpt w-full font-mono-code text-center tracking-[0.24em] uppercase font-semibold"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="player-name"
                  className="block text-sm font-medium text-[#0d0d0d]"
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
                  className="input-chatgpt w-full"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || roomCode.length !== 4 || playerName.trim().length < 2}
              className="btn-primary w-full h-12 px-4 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{busy ? 'Қосылуда...' : 'Ойынға кіру'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="lg:col-span-5 rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-[#f4f4f4] border border-[#e6e6e6] flex items-center justify-center text-[#0d0d0d]">
                <Monitor size={18} />
              </div>
              <span className="block text-xs font-semibold text-[#676767] pt-1">
                Оқытушы / Жүргізуші
              </span>
              <h2 className="text-2xl leading-7 font-semibold text-[#0d0d0d]">
                Жаңа бөлме ашу
              </h2>
              <p className="text-sm text-[#676767] leading-5">
                Проекторда не экранда ашып, топпен ойнаңыз — барлық кезеңдер
                мен нәтижелер автоматты түрде жүреді.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#f4f4f4] px-3.5 py-2.5 text-xs text-[#676767]">
                <span>Ұзақтығы</span>
                <span className="font-semibold text-[#0d0d0d]">10–15 мин · 10 сұрақ</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onCreateRoom}
                className="btn-secondary w-full h-12 px-4 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Monitor size={16} />
                <span>{busy ? 'Бөлме жасалуда...' : 'Бөлме ашу (Host)'}</span>
              </button>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0d0d0d]">
              Ойын құрылымы — 3 кезең
            </h3>
            <span className="text-xs text-[#676767]">Барлығы: 10 тапсырма</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roundCards.map(({ meta, icon: Icon }) => (
              <div
                key={meta.round}
                className="rounded-xl bg-[#f4f4f4] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#e6e6e6] px-2.5 py-0.5 text-xs font-semibold text-[#0d0d0d]">
                    <Icon size={13} />
                    {meta.round}-раунд
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono-code text-[#676767]">
                    <Clock size={13} />
                    {meta.durationSec} сек
                  </span>
                </div>
                <div>
                  <h4 className="text-base font-semibold text-[#0d0d0d]">
                    {meta.title}
                  </h4>
                  <p className="text-sm text-[#676767] mt-1">{meta.mechanics}</p>
                </div>
                <div className="pt-2 border-t border-[#e3e3e3] text-xs text-[#676767]">
                  Силлабус: <span className="text-[#0d0d0d] font-medium">{meta.syllabus}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e6e6e6] py-5 px-4 sm:px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#676767]">
          <span>«5 секунд» · Синхронды аударма практикумы</span>
          <span>Firebase Realtime Database арқылы нақты уақытта синхрондалады</span>
        </div>
      </footer>
    </div>
  );
}
