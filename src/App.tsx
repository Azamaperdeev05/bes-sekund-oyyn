import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { HostView } from './components/HostView';
import { PlayerView } from './components/PlayerView';
import { useAuth } from './hooks/useAuth';
import { useServerClock } from './hooks/useServerClock';
import { isFirebaseConfigured } from './lib/firebase';
import { HomePage } from './pages/HomePage';
import { createRoom, joinRoom, subscribeRoom } from './services/roomService';
import type { RoomData } from './types/game';
import { normalizeRoomCode } from './utils/roomCode';

type SessionRole = 'host' | 'player';

interface StoredSession {
  roomCode: string;
  role: SessionRole;
  name?: string;
}

const SESSION_KEY = 'bes_sekund_session_v1';

function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed?.roomCode && (parsed.role === 'host' || parsed.role === 'player')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function App() {
  const { uid, loading: authLoading, error: authError } = useAuth();
  const { offsetMs, getServerNow } = useServerClock();

  const urlRoom =
    typeof window !== 'undefined'
      ? normalizeRoomCode(new URLSearchParams(window.location.search).get('room') ?? '')
      : '';

  const [session, setSession] = useState<StoredSession | null>(() => readStoredSession());
  const [room, setRoom] = useState<RoomData | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.roomCode || !uid) {
      setRoom(null);
      return;
    }

    setRoomLoading(true);
    const unsub = subscribeRoom(
      session.roomCode,
      (data) => {
        setRoomLoading(false);
        if (!data) {
          sessionStorage.removeItem(SESSION_KEY);
          setSession(null);
          setRoom(null);
          setError('Бөлме табылмады немесе жабылған.');
          return;
        }
        setRoom(data);
      },
      (err) => {
        setRoomLoading(false);
        setError(err.message);
      }
    );

    return () => unsub();
  }, [session?.roomCode, uid]);

  const handleCreateRoom = async () => {
    if (!uid) return;
    setError(null);
    setBusy(true);
    try {
      const code = await createRoom(uid);
      const next: StoredSession = { roomCode: code, role: 'host' };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setSession(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Бөлме ашу сәтсіз аяқталды.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (code: string, name: string) => {
    if (!uid) return;
    setError(null);
    setBusy(true);
    try {
      const cleanCode = await joinRoom(code, uid, name);
      const next: StoredSession = { roomCode: cleanCode, role: 'player', name: name.trim() };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setSession(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Бөлмеге кіру сәтсіз аяқталды.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setRoom(null);
    setError(null);
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#162032] border border-amber-500/40 p-6 space-y-3 text-center">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="font-display font-bold text-xl text-white">
            Firebase баптаулары табылмады
          </h1>
          <p className="text-sm text-slate-300">
            Жобаны іске қосу үшін <code className="font-mono-code">.env.local</code>{' '}
            файлына <code className="font-mono-code">VITE_FIREBASE_*</code> айнымалыларын
            енгізіңіз.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading || (session && roomLoading && !room)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-300">
          <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
          <span className="text-sm font-medium">Firebase жүйесіне қосылуда...</span>
        </div>
      </div>
    );
  }

  if (authError && !uid) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#162032] border border-rose-500/40 p-6 space-y-3 text-center">
          <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="font-display font-bold text-xl text-white">Қосылу қатесі</h1>
          <p className="text-sm text-rose-200">{authError}</p>
        </div>
      </div>
    );
  }

  if (session && room && uid) {
    const isHost = session.role === 'host' && room.hostId === uid;
    if (isHost) {
      return (
        <HostView
          roomCode={session.roomCode}
          room={room}
          offsetMs={offsetMs}
          getServerNow={getServerNow}
          onLeave={handleLeave}
        />
      );
    }

    return (
      <PlayerView
        roomCode={session.roomCode}
        uid={uid}
        room={room}
        offsetMs={offsetMs}
        getServerNow={getServerNow}
        onLeave={handleLeave}
      />
    );
  }

  return (
    <HomePage
      initialRoomCode={urlRoom}
      initialName=""
      busy={busy}
      error={error}
      onJoinRoom={handleJoinRoom}
      onCreateRoom={handleCreateRoom}
    />
  );
}

export default App;
