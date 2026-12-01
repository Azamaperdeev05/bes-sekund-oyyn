import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader } from 'reicon-react';
import { HostView } from './components/HostView';
import { PlayerView } from './components/PlayerView';
import { SoloView } from './components/SoloView';
import { useAuth } from './hooks/useAuth';
import { useServerClock } from './hooks/useServerClock';
import { isFirebaseConfigured } from './lib/firebase';
import { HomePage } from './pages/HomePage';
import { createRoom, joinRoom, joinRoomAuto, subscribeRoom } from './services/roomService';
import type { RoomData } from './types/game';
import { normalizeRoomCode } from './utils/roomCode';

type SessionRole = 'host' | 'player';

interface StoredSession {
  roomCode: string;
  role: SessionRole;
  name?: string;
  isAutoNamed?: boolean;
}

const SESSION_KEY = 'bes_sekund_session_v1';
const PLAYER_NAME_KEY = 'bes_sekund_player_name_v1';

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

function readSavedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name.trim());
  } catch {
    // Ignore storage restriction
  }
}

function clearRoomQueryParam(): void {
  if (typeof window === 'undefined') return;
  if (window.location.search.includes('room=')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

export function App() {
  const { uid, loading: authLoading, error: authError } = useAuth();
  const { offsetMs, getServerNow } = useServerClock();

  const initialUrlRoom =
    typeof window !== 'undefined'
      ? normalizeRoomCode(new URLSearchParams(window.location.search).get('room') ?? '')
      : '';

  const [session, setSession] = useState<StoredSession | null>(() => {
    const stored = readStoredSession();
    if (initialUrlRoom.length === 4) {
      if (stored && stored.roomCode === initialUrlRoom) {
        return stored;
      }
      return null;
    }
    return stored;
  });

  const [room, setRoom] = useState<RoomData | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [autoJoining, setAutoJoining] = useState(
    () => initialUrlRoom.length === 4 && (!readStoredSession() || readStoredSession()?.roomCode !== initialUrlRoom)
  );
  const [busy, setBusy] = useState(false);
  const [soloMode, setSoloMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoJoinAttemptedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!uid || initialUrlRoom.length !== 4) {
      setAutoJoining(false);
      return;
    }

    const stored = readStoredSession();
    if (stored && stored.roomCode === initialUrlRoom) {
      setAutoJoining(false);
      return;
    }

    if (autoJoinAttemptedRef.current === initialUrlRoom) {
      return;
    }
    autoJoinAttemptedRef.current = initialUrlRoom;
    setAutoJoining(true);
    setError(null);

    const savedName = readSavedPlayerName();
    joinRoomAuto(initialUrlRoom, uid, savedName)
      .then((res) => {
        const next: StoredSession = {
          roomCode: res.code,
          role: 'player',
          name: res.name,
          isAutoNamed: res.isAutoNamed,
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
        setSession(next);
      })
      .catch((err: unknown) => {
        clearRoomQueryParam();
        setError(err instanceof Error ? err.message : 'Бөлмеге кіру сәтсіз аяқталды.');
      })
      .finally(() => {
        setAutoJoining(false);
      });
  }, [uid, initialUrlRoom]);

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
          clearRoomQueryParam();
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
      const cleanName = name.trim();
      savePlayerName(cleanName);
      const next: StoredSession = {
        roomCode: cleanCode,
        role: 'player',
        name: cleanName,
        isAutoNamed: false,
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setSession(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Бөлмеге кіру сәтсіз аяқталды.');
    } finally {
      setBusy(false);
    }
  };

  const handlePlayerRenamed = (newName: string) => {
    savePlayerName(newName);
    setSession((prev) => {
      if (!prev) return prev;
      const next: StoredSession = { ...prev, name: newName, isAutoNamed: false };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleLeave = () => {
    sessionStorage.removeItem(SESSION_KEY);
    clearRoomQueryParam();
    setSession(null);
    setRoom(null);
    setError(null);
  };

  if (soloMode) {
    return <SoloView onExit={() => setSoloMode(false)} />;
  }

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-3 text-center">
          <AlertTriangle size={32} className="text-[#ff002a] mx-auto" />
          <h1 className="text-lg font-semibold text-[#0d0d0d]">
            Firebase баптаулары табылмады
          </h1>
          <p className="text-sm text-[#676767]">
            Жобаны іске қосу үшін <code className="font-mono-code">.env.local</code>{' '}
            файлына <code className="font-mono-code">VITE_FIREBASE_*</code> айнымалыларын
            енгізіңіз.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading || autoJoining || (session && roomLoading && !room)) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-[#676767]">
          <Loader size={28} className="animate-spin text-[#0d0d0d]" />
          <span className="text-sm font-medium">
            {autoJoining && initialUrlRoom
              ? `${initialUrlRoom} бөлмесіне қосылуда...`
              : 'Firebase жүйесіне қосылуда...'}
          </span>
        </div>
      </div>
    );
  }

  if (authError && !uid) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg bg-[#fcfcfc] border border-[#e6e6e6] p-6 space-y-3 text-center">
          <AlertTriangle size={32} className="text-[#ff002a] mx-auto" />
          <h1 className="text-lg font-semibold text-[#0d0d0d]">Қосылу қатесі</h1>
          <p className="text-sm text-[#ba2623]">{authError}</p>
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
        isAutoNamed={Boolean(session.isAutoNamed)}
        onRenamed={handlePlayerRenamed}
        onLeave={handleLeave}
      />
    );
  }

  return (
    <HomePage
      initialRoomCode={initialUrlRoom}
      initialName={readSavedPlayerName()}
      busy={busy}
      error={error}
      onJoinRoom={handleJoinRoom}
      onCreateRoom={handleCreateRoom}
      onStartSolo={() => setSoloMode(true)}
    />
  );
}

export default App;
