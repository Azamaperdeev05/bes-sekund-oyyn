import type { NominationCard, PlayerRecord, RoundNumber } from '../types/game';

export function calculateOptionPoints(
  round: RoundNumber,
  isCorrect: boolean,
  elapsedMs: number,
  durationSec: number
): { base: number; speedBonus: number; total: number } {
  if (!isCorrect) {
    return { base: 0, speedBonus: 0, total: 0 };
  }

  const totalMs = Math.max(1000, durationSec * 1000);
  const ratio = Math.max(0, Math.min(1, (totalMs - elapsedMs) / totalMs));

  const base = round === 3 ? 200 : round === 2 ? 120 : 100;
  const maxBonus = round === 3 ? 100 : round === 2 ? 40 : 50;
  const speedBonus = Math.round(maxBonus * ratio);

  return { base, speedBonus, total: base + speedBonus };
}

export function computeNominations(
  players: Array<PlayerRecord & { uid: string }>
): NominationCard[] {
  const accurateCandidates = [...players]
    .filter((p) => (p.stats?.totalCorrect ?? 0) > 0)
    .sort(
      (a, b) =>
        b.stats.totalCorrect - a.stats.totalCorrect ||
        a.stats.totalCorrectTimeMs - b.stats.totalCorrectTimeMs ||
        b.score - a.score
    );
  const accurateWinner = accurateCandidates[0];

  const lightningCandidates = players
    .filter((p) => (p.stats?.totalCorrect ?? 0) > 0)
    .map((p) => ({
      player: p,
      avgSec: p.stats.totalCorrectTimeMs / p.stats.totalCorrect / 1000,
    }))
    .sort(
      (a, b) =>
        a.avgSec - b.avgSec ||
        b.player.stats.totalCorrect - a.player.stats.totalCorrect
    );
  const lightningWinner = lightningCandidates[0];

  const compCandidates = [...players]
    .filter((p) => (p.stats?.r3Correct ?? 0) > 0)
    .sort(
      (a, b) =>
        b.stats.r3Score - a.stats.r3Score ||
        b.stats.r3Correct - a.stats.r3Correct ||
        b.score - a.score
    );
  const compWinner = compCandidates[0];

  return [
    {
      id: 'accurate',
      title: 'Ең дәл аудармашы',
      subtitle: 'Барлық 3 раундта ең көп дұрыс нұсқа таңдаған',
      winnerUid: accurateWinner ? accurateWinner.uid : null,
      winnerName: accurateWinner ? accurateWinner.name : null,
      metricLabel: accurateWinner
        ? `${accurateWinner.stats.totalCorrect} / 10 дәл жауап`
        : 'Дерек жоқ',
    },
    {
      id: 'lightning',
      title: 'Найзағай',
      subtitle: 'Дұрыс жауаптарды ең жылдам таңдаған',
      winnerUid: lightningWinner ? lightningWinner.player.uid : null,
      winnerName: lightningWinner ? lightningWinner.player.name : null,
      metricLabel: lightningWinner
        ? `Орташа ${lightningWinner.avgSec.toFixed(1)} сек`
        : 'Дерек жоқ',
    },
    {
      id: 'compensation',
      title: 'Компенсация шебері',
      subtitle: 'Финалдық 3-раундта ең жоғары нәтиже көрсеткен',
      winnerUid: compWinner ? compWinner.uid : null,
      winnerName: compWinner ? compWinner.name : null,
      metricLabel: compWinner
        ? `${compWinner.stats.r3Score} ұпай (3-раунд)`
        : 'Дерек жоқ',
    },
  ];
}
