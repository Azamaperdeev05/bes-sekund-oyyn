import { describe, expect, it } from 'vitest';
import { QUESTIONS, ROUND_1_QUESTIONS, ROUND_2_QUESTIONS, ROUND_3_QUESTIONS } from '../../data/questions';
import type { PlayerRecord } from '../../types/game';
import {
  calculateOpenRoundDeltas,
  calculateRound1Points,
  computeNominations,
} from '../scoring';
import { countWords, getWordLimitStatus } from '../wordCount';

describe('wordCount', () => {
  it('counts Kazakh, Russian, and English words accurately and ignores standalone dashes', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
    expect(countWords('Ашығын айтсақ — компания қаржылық дағдарыста.')).toBe(5);
    expect(countWords('Күтпеген жағдаймен ертеңгі жиын келесі аптаға шегерілді.')).toBe(7);
    expect(countWords('ӘІҢҒҮҰҚӨҺ әіңғүұқөһ 123')).toBe(3);
  });

  it('determines limit status correctly', () => {
    expect(getWordLimitStatus(0, 7)).toBe('empty');
    expect(getWordLimitStatus(4, 7)).toBe('ok');
    expect(getWordLimitStatus(6, 7)).toBe('near');
    expect(getWordLimitStatus(7, 7)).toBe('near');
    expect(getWordLimitStatus(8, 7)).toBe('exceeded');
  });
});

describe('question bank integrity', () => {
  it('has 10 questions across 3 rounds', () => {
    expect(ROUND_1_QUESTIONS).toHaveLength(4);
    expect(ROUND_2_QUESTIONS).toHaveLength(4);
    expect(ROUND_3_QUESTIONS).toHaveLength(2);
    expect(QUESTIONS).toHaveLength(10);
  });

  it('has exactly one ideal option at varied indices in Round 1', () => {
    const indices = ROUND_1_QUESTIONS.map((q) => {
      const idealCount = q.options.filter((o) => o.category === 'ideal').length;
      expect(idealCount).toBe(1);
      expect(q.options[q.correctIndex].category).toBe('ideal');
      return q.correctIndex;
    });
    expect(new Set(indices).size).toBeGreaterThan(1);
  });

  it('every Round 2 & 3 referenceAnswer fits within wordLimit', () => {
    for (const q of [...ROUND_2_QUESTIONS, ...ROUND_3_QUESTIONS]) {
      const wc = countWords(q.referenceAnswer);
      expect(wc).toBeGreaterThan(0);
      expect(wc).toBeLessThanOrEqual(q.wordLimit);
    }
  });
});

describe('scoring', () => {
  it('computes Round 1 base + speed bonus within [0, 150]', () => {
    expect(calculateRound1Points(false, 2000, 15).total).toBe(0);
    const instant = calculateRound1Points(true, 0, 15);
    expect(instant.total).toBe(150);
    const half = calculateRound1Points(true, 7500, 15);
    expect(half.total).toBe(125);
    const end = calculateRound1Points(true, 15000, 15);
    expect(end.total).toBe(100);
  });

  it('computes Round 2 open scoring for 3+ players', () => {
    const { deltas, votesReceivedByUid } = calculateOpenRoundDeltas({
      round: 2,
      wordLimit: 7,
      playerUids: ['u1', 'u2', 'u3'],
      submissions: {
        u1: { text: 'Бюджет бекітілмегендіктен жоба басталмайды', wordCount: 4, elapsedMs: 5000, submittedAt: 1 },
        u2: { text: 'Келісім кешікті', wordCount: 2, elapsedMs: 6000, submittedAt: 1 },
        u3: { text: 'Ай соңына дейін күтеміз', wordCount: 4, elapsedMs: 7000, submittedAt: 1 },
      },
      votes: {
        u1: { targetUid: 'u2', votedAt: 2 },
        u2: { targetUid: 'u1', votedAt: 2 },
        u3: { targetUid: 'u1', votedAt: 2 },
      },
    });
    expect(votesReceivedByUid.u1).toBe(2);
    expect(deltas.u1.delta).toBe(30 + 200);
    expect(deltas.u2.delta).toBe(30 + 100);
    expect(deltas.u3.delta).toBe(30);
  });

  it('handles 2-player rating mode + Round 3 x2 multiplier + Expert Pick', () => {
    const { deltas } = calculateOpenRoundDeltas({
      round: 3,
      wordLimit: 5,
      playerUids: ['u1', 'u2'],
      submissions: {
        u1: { text: 'Ашығын айтсақ компания дағдарыста', wordCount: 4, elapsedMs: 5000, submittedAt: 1 },
        u2: { text: 'Компания қиын жағдайда тұр', wordCount: 4, elapsedMs: 6000, submittedAt: 1 },
      },
      votes: {
        u1: { targetUid: 'u2', rating: 3, votedAt: 2 },
        u2: { targetUid: 'u1', rating: 5, votedAt: 2 },
      },
      expertPickUid: 'u1',
    });
    // u1: base 60 + rating 5*25*2 (250) + expert 150 = 460
    expect(deltas.u1.delta).toBe(460);
    // u2: base 60 + rating 3*25*2 (150) = 210
    expect(deltas.u2.delta).toBe(210);
  });

  it('computes final nominations properly', () => {
    const players: Array<PlayerRecord & { uid: string }> = [
      {
        uid: 'u1',
        name: 'Айгерім',
        score: 500,
        online: true,
        joinedAt: 1,
        stats: { r1Correct: 3, r1TotalTimeMs: 9000, openWordsTotal: 20, openSubmissionsCount: 4, votesReceived: 5 },
      },
      {
        uid: 'u2',
        name: 'Данияр',
        score: 480,
        online: true,
        joinedAt: 2,
        stats: { r1Correct: 4, r1TotalTimeMs: 16000, openWordsTotal: 14, openSubmissionsCount: 4, votesReceived: 2 },
      },
    ];

    const noms = computeNominations(players);
    expect(noms.find((n) => n.id === 'compact')?.winnerUid).toBe('u2');
    expect(noms.find((n) => n.id === 'lightning')?.winnerUid).toBe('u1');
    expect(noms.find((n) => n.id === 'audience')?.winnerUid).toBe('u1');
  });
});
