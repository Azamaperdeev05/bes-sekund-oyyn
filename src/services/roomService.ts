import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  set,
  update,
  type Unsubscribe,
} from 'firebase/database';
import { db } from '../lib/firebase';
import { QUESTIONS, getQuestionKey } from '../data/questions';
import type { PlayerRecord, RoomData } from '../types/game';
import { generateRoomCode, normalizeRoomCode } from '../utils/roomCode';
import { calculateOptionPoints } from '../utils/scoring';

const MAX_PLAYERS = 15;

function requireDb() {
  if (!db) {
    throw new Error('Firebase Realtime Database қосылмаған.');
  }
  return db;
}

export async function createRoom(hostUid: string): Promise<string> {
  const database = requireDb();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateRoomCode(4);
    const roomRef = ref(database, `rooms/${code}`);
    const existing = await get(roomRef);
    if (!existing.exists()) {
      const initialRoom: RoomData = {
        hostId: hostUid,
        status: 'lobby',
        round: 1,
        questionIndex: 0,
        flatIndex: 0,
        timerEndsAt: 0,
        timerDurationSec: 25,
        createdAt: Date.now(),
      };
      await set(roomRef, initialRoom);
      return code;
    }
  }

  throw new Error('Бос бөлме коды табылмады. Қайта байқап көріңіз.');
}

async function writePlayerJoin(
  code: string,
  uid: string,
  resolvedName: string,
  isReturning: boolean
): Promise<void> {
  const database = requireDb();
  const playerRef = ref(database, `rooms/${code}/players/${uid}`);
  const onlineRef = ref(database, `rooms/${code}/players/${uid}/online`);

  if (isReturning) {
    await update(playerRef, {
      name: resolvedName,
      online: true,
    });
  } else {
    const record: PlayerRecord = {
      name: resolvedName,
      score: 0,
      online: true,
      joinedAt: Date.now(),
      stats: {
        totalCorrect: 0,
        totalCorrectTimeMs: 0,
        r3Correct: 0,
        r3Score: 0,
      },
    };
    await set(playerRef, record);
  }

  await onDisconnect(onlineRef).set(false);
}

export async function joinRoom(
  rawCode: string,
  uid: string,
  rawName: string
): Promise<string> {
  const database = requireDb();
  const code = normalizeRoomCode(rawCode);
  const cleanName = rawName.trim().slice(0, 24);

  if (code.length !== 4) {
    throw new Error('Бөлме коды 4 таңбадан тұруы тиіс.');
  }
  if (cleanName.length < 2) {
    throw new Error('Есіміңіз кемінде 2 әріптен тұруы тиіс.');
  }

  const snap = await get(ref(database, `rooms/${code}`));
  if (!snap.exists()) {
    throw new Error(`${code} бөлмесі табылмады. Кодты тексеріңіз.`);
  }

  const room = snap.val() as RoomData;
  const players = room.players ?? {};
  const isReturning = Boolean(players[uid]);

  if (!isReturning && Object.keys(players).length >= MAX_PLAYERS) {
    throw new Error('Бөлмеде орын толы (максимум 15 ойыншы).');
  }

  await writePlayerJoin(code, uid, cleanName, isReturning);
  return code;
}

export async function joinRoomAuto(
  rawCode: string,
  uid: string,
  savedName?: string
): Promise<{ code: string; name: string; isAutoNamed: boolean }> {
  const database = requireDb();
  const code = normalizeRoomCode(rawCode);

  if (code.length !== 4) {
    throw new Error('Бөлме коды 4 таңбадан тұруы тиіс.');
  }

  const snap = await get(ref(database, `rooms/${code}`));
  if (!snap.exists()) {
    throw new Error(`${code} бөлмесі табылмады немесе жабылған.`);
  }

  const room = snap.val() as RoomData;
  const players = room.players ?? {};
  const existing = players[uid];
  const isReturning = Boolean(existing);

  if (!isReturning && Object.keys(players).length >= MAX_PLAYERS) {
    throw new Error('Бөлмеде орын толы (максимум 15 ойыншы).');
  }

  const cleanSaved = savedName?.trim().slice(0, 24) ?? '';
  let resolvedName: string;
  let isAutoNamed = false;

  if (isReturning && existing?.name) {
    resolvedName = existing.name;
  } else if (cleanSaved.length >= 2) {
    resolvedName = cleanSaved;
  } else {
    resolvedName = `Ойыншы ${Object.keys(players).length + 1}`;
    isAutoNamed = true;
  }

  await writePlayerJoin(code, uid, resolvedName, isReturning);
  return { code, name: resolvedName, isAutoNamed };
}

export async function updatePlayerName(
  roomCode: string,
  uid: string,
  rawName: string
): Promise<string> {
  const database = requireDb();
  const cleanName = rawName.trim().slice(0, 24);
  if (cleanName.length < 2) {
    throw new Error('Есім кемінде 2 әріптен тұруы тиіс.');
  }
  await set(ref(database, `rooms/${roomCode}/players/${uid}/name`), cleanName);
  return cleanName;
}

export async function reconnectPresence(roomCode: string, uid: string): Promise<void> {
  const database = requireDb();
  const onlineRef = ref(database, `rooms/${roomCode}/players/${uid}/online`);
  await set(onlineRef, true);
  await onDisconnect(onlineRef).set(false);
}

export function subscribeRoom(
  roomCode: string,
  onData: (room: RoomData | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const database = requireDb();
  const roomRef = ref(database, `rooms/${roomCode}`);
  return onValue(
    roomRef,
    (snap) => {
      onData(snap.exists() ? (snap.val() as RoomData) : null);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function removePlayer(roomCode: string, targetUid: string): Promise<void> {
  const database = requireDb();
  await remove(ref(database, `rooms/${roomCode}/players/${targetUid}`));
}

export async function startRoundIntro(
  roomCode: string,
  flatIndex: number
): Promise<void> {
  const database = requireDb();
  const question = QUESTIONS[flatIndex];
  if (!question) {
    await update(ref(database, `rooms/${roomCode}`), {
      status: 'podium',
      timerEndsAt: 0,
    });
    return;
  }

  await update(ref(database, `rooms/${roomCode}`), {
    status: 'round_intro',
    flatIndex,
    round: question.round,
    questionIndex: question.questionIndex,
    timerDurationSec: question.durationSec,
    timerEndsAt: 0,
  });
}

export async function startQuestion(
  roomCode: string,
  flatIndex: number,
  serverNowMs: number
): Promise<void> {
  const database = requireDb();
  const question = QUESTIONS[flatIndex];
  if (!question) {
    await update(ref(database, `rooms/${roomCode}`), {
      status: 'podium',
      timerEndsAt: 0,
    });
    return;
  }

  await update(ref(database, `rooms/${roomCode}`), {
    status: 'question',
    flatIndex,
    round: question.round,
    questionIndex: question.questionIndex,
    timerDurationSec: question.durationSec,
    timerEndsAt: serverNowMs + question.durationSec * 1000,
  });
}

export async function submitOptionAnswer(
  roomCode: string,
  qKey: string,
  uid: string,
  optionIndex: number,
  elapsedMs: number
): Promise<void> {
  const database = requireDb();
  await set(ref(database, `rooms/${roomCode}/submissions/${qKey}/${uid}`), {
    optionIndex,
    elapsedMs: Math.max(0, Math.round(elapsedMs)),
    submittedAt: Date.now(),
  });
}

export async function revealAndScore(roomCode: string, room: RoomData): Promise<void> {
  const database = requireDb();
  const question = QUESTIONS[room.flatIndex];
  if (!question) return;

  const qKey = getQuestionKey(question.round, question.questionIndex);
  if (room.scored?.[qKey]) {
    await update(ref(database, `rooms/${roomCode}`), {
      status: 'reveal',
      timerEndsAt: 0,
    });
    return;
  }

  const players = room.players ?? {};
  const playerUids = Object.keys(players);
  const subs = room.submissions?.[qKey] ?? {};

  const updates: Record<string, unknown> = {
    status: 'reveal',
    timerEndsAt: 0,
    [`scored/${qKey}`]: true,
  };

  for (const uid of playerUids) {
    const player = players[uid];
    const sub = subs[uid];
    const isCorrect = sub?.optionIndex === question.correctIndex;
    const elapsedMs = sub?.elapsedMs ?? question.durationSec * 1000;
    const pts = calculateOptionPoints(
      question.round,
      isCorrect,
      elapsedMs,
      question.durationSec
    );

    updates[`players/${uid}/score`] = (player.score ?? 0) + pts.total;
    if (isCorrect) {
      updates[`players/${uid}/stats/totalCorrect`] =
        (player.stats?.totalCorrect ?? 0) + 1;
      updates[`players/${uid}/stats/totalCorrectTimeMs`] =
        (player.stats?.totalCorrectTimeMs ?? 0) + elapsedMs;
      if (question.round === 3) {
        updates[`players/${uid}/stats/r3Correct`] =
          (player.stats?.r3Correct ?? 0) + 1;
        updates[`players/${uid}/stats/r3Score`] =
          (player.stats?.r3Score ?? 0) + pts.total;
      }
    }

    updates[`lastRoundDeltas/${qKey}/${uid}`] = {
      delta: pts.total,
      reason: isCorrect
        ? `Дұрыс (+${pts.base}) · Жылдамдық (+${pts.speedBonus})`
        : sub?.optionIndex !== undefined
        ? 'Қате нұсқа'
        : 'Уақыт үлгермеді',
    };
  }

  await update(ref(database, `rooms/${roomCode}`), updates);
}

export async function advanceOrFinish(
  roomCode: string,
  room: RoomData,
  serverNowMs: number
): Promise<void> {
  const nextIndex = room.flatIndex + 1;
  if (nextIndex >= QUESTIONS.length) {
    const database = requireDb();
    await update(ref(database, `rooms/${roomCode}`), {
      status: 'podium',
      timerEndsAt: 0,
    });
    return;
  }

  const currentQuestion = QUESTIONS[room.flatIndex];
  const nextQuestion = QUESTIONS[nextIndex];
  if (currentQuestion && nextQuestion && nextQuestion.round !== currentQuestion.round) {
    await startRoundIntro(roomCode, nextIndex);
    return;
  }

  await startQuestion(roomCode, nextIndex, serverNowMs);
}

export async function resetRoomToLobby(roomCode: string, room: RoomData): Promise<void> {
  const database = requireDb();
  const players = room.players ?? {};
  const updates: Record<string, unknown> = {
    status: 'lobby',
    round: 1,
    questionIndex: 0,
    flatIndex: 0,
    timerEndsAt: 0,
    timerDurationSec: 25,
    submissions: null,
    scored: null,
    lastRoundDeltas: null,
  };

  for (const uid of Object.keys(players)) {
    updates[`players/${uid}/score`] = 0;
    updates[`players/${uid}/stats`] = {
      totalCorrect: 0,
      totalCorrectTimeMs: 0,
      r3Correct: 0,
      r3Score: 0,
    };
  }

  await update(ref(database, `rooms/${roomCode}`), updates);
}
