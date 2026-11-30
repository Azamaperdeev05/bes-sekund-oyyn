import type {
  NominationCard,
  PlayerRecord,
  RoundDeltaRecord,
  RoundNumber,
  SubmissionRecord,
  VoteRecord,
} from '../types/game';

export function calculateRound1Points(
  isCorrect: boolean,
  elapsedMs: number,
  durationSec: number
): { base: number; speedBonus: number; total: number } {
  if (!isCorrect) {
    return { base: 0, speedBonus: 0, total: 0 };
  }
  const totalMs = Math.max(1000, durationSec * 1000);
  const ratio = Math.max(0, Math.min(1, (totalMs - elapsedMs) / totalMs));
  const base = 100;
  const speedBonus = Math.round(50 * ratio);
  return { base, speedBonus, total: base + speedBonus };
}

export interface OpenRoundScoringInput {
  round: 2 | 3;
  wordLimit: number;
  playerUids: string[];
  submissions: Record<string, SubmissionRecord>;
  votes: Record<string, VoteRecord>;
  expertPickUid?: string;
}

export interface OpenRoundScoringOutput {
  deltas: Record<string, RoundDeltaRecord>;
  votesReceivedByUid: Record<string, number>;
}

export function calculateOpenRoundDeltas(
  input: OpenRoundScoringInput
): OpenRoundScoringOutput {
  const { round, wordLimit, playerUids, submissions, votes, expertPickUid } = input;
  const multiplier = round === 3 ? 2 : 1;
  const validSubmitterCount = Object.values(submissions).filter(
    (s) => (s.wordCount ?? 0) > 0 && (s.wordCount ?? 0) <= wordLimit
  ).length;
  const isTwoPlayerMode = playerUids.length === 2 || validSubmitterCount === 2;

  const deltas: Record<string, RoundDeltaRecord> = {};
  const votesReceivedByUid: Record<string, number> = {};

  for (const uid of playerUids) {
    votesReceivedByUid[uid] = 0;
  }

  for (const [voterUid, vote] of Object.entries(votes)) {
    if (!vote?.targetUid || vote.targetUid === voterUid) continue;
    if (votesReceivedByUid[vote.targetUid] === undefined) {
      votesReceivedByUid[vote.targetUid] = 0;
    }
    votesReceivedByUid[vote.targetUid] += 1;
  }

  for (const uid of playerUids) {
    const sub = submissions[uid];
    const wordCount = sub?.wordCount ?? 0;
    const isValid = Boolean(sub?.text?.trim()) && wordCount > 0 && wordCount <= wordLimit;

    if (!isValid) {
      deltas[uid] = { delta: 0, reason: 'Жауап жіберілмеді' };
      continue;
    }

    let points = 30 * multiplier;
    const parts: string[] = [`Тапсырма (+${30 * multiplier})`];

    if (isTwoPlayerMode) {
      const peerRatings = Object.entries(votes)
        .filter(([voterUid, v]) => voterUid !== uid && v.targetUid === uid && typeof v.rating === 'number')
        .map(([, v]) => Math.max(1, Math.min(5, v.rating ?? 3)));

      if (peerRatings.length > 0) {
        const avgRating = peerRatings.reduce((acc, n) => acc + n, 0) / peerRatings.length;
        const ratingPts = Math.round(avgRating * 25 * multiplier);
        points += ratingPts;
        parts.push(`Бағалау ${avgRating.toFixed(1)}/5 (+${ratingPts})`);
      }
    } else {
      const voteCount = votesReceivedByUid[uid] ?? 0;
      if (voteCount > 0) {
        const votePts = voteCount * 100 * multiplier;
        points += votePts;
        parts.push(`${voteCount} дауыс (+${votePts})`);
      }
    }

    if (expertPickUid && expertPickUid === uid) {
      const expertBonus = round === 3 ? 150 : 100;
      points += expertBonus;
      parts.push(`Сарапшы таңдауы (+${expertBonus})`);
    }

    deltas[uid] = {
      delta: points,
      reason: parts.join(' · '),
    };
  }

  return { deltas, votesReceivedByUid };
}

export function deterministicShuffle<T extends { uid: string }>(
  items: T[],
  seedKey: string
): T[] {
  const hashStr = (str: string): number => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  return [...items].sort((a, b) => {
    const ha = hashStr(`${seedKey}:${a.uid}`);
    const hb = hashStr(`${seedKey}:${b.uid}`);
    return ha - hb;
  });
}

export function computeNominations(
  players: Array<PlayerRecord & { uid: string }>
): NominationCard[] {
  const compactCandidates = players
    .filter((p) => (p.stats?.openSubmissionsCount ?? 0) > 0)
    .map((p) => ({
      player: p,
      avgWords: p.stats.openWordsTotal / p.stats.openSubmissionsCount,
    }))
    .sort((a, b) => a.avgWords - b.avgWords || b.player.score - a.player.score);

  const compactWinner = compactCandidates[0];

  const lightningCandidates = players
    .filter((p) => (p.stats?.r1Correct ?? 0) > 0)
    .map((p) => ({
      player: p,
      avgSec: p.stats.r1TotalTimeMs / p.stats.r1Correct / 1000,
    }))
    .sort((a, b) => a.avgSec - b.avgSec || b.player.stats.r1Correct - a.player.stats.r1Correct);

  const lightningWinner = lightningCandidates[0];

  const audienceCandidates = [...players]
    .filter((p) => (p.stats?.votesReceived ?? 0) > 0)
    .sort((a, b) => b.stats.votesReceived - a.stats.votesReceived || b.score - a.score);

  const audienceWinner = audienceCandidates[0];

  return [
    {
      id: 'compact',
      title: 'Ең ықшам аудармашы',
      subtitle: '2–3 раундтағы орташа сөз саны ең аз',
      winnerUid: compactWinner ? compactWinner.player.uid : null,
      winnerName: compactWinner ? compactWinner.player.name : null,
      metricLabel: compactWinner
        ? `Орташа ${compactWinner.avgWords.toFixed(1)} сөз`
        : 'Дерек жоқ',
    },
    {
      id: 'lightning',
      title: 'Найзағай',
      subtitle: '1-раундта ең жылдам дұрыс жауап берген',
      winnerUid: lightningWinner ? lightningWinner.player.uid : null,
      winnerName: lightningWinner ? lightningWinner.player.name : null,
      metricLabel: lightningWinner
        ? `Орташа ${lightningWinner.avgSec.toFixed(1)} сек`
        : 'Дерек жоқ',
    },
    {
      id: 'audience',
      title: 'Көрермен көзайымы',
      subtitle: 'Дауыс беруде ең көп қолдау жинаған',
      winnerUid: audienceWinner ? audienceWinner.uid : null,
      winnerName: audienceWinner ? audienceWinner.name : null,
      metricLabel: audienceWinner
        ? `${audienceWinner.stats.votesReceived} дауыс`
        : 'Дерек жоқ',
    },
  ];
}

export function getRoundMultiplier(round: RoundNumber): number {
  return round === 3 ? 2 : 1;
}
