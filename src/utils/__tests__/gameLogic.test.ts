import { describe, expect, it } from 'vitest';
import {
  QUESTIONS,
  ROUND_1_QUESTIONS,
  ROUND_2_QUESTIONS,
  ROUND_3_QUESTIONS,
} from '../../data/questions';
import type { PlayerRecord } from '../../types/game';
import { calculateOptionPoints, computeNominations } from '../scoring';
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
    expect(getWordLimitStatus(8, 7)).toBe('exceeded');
  });
});

describe('question bank integrity', () => {
  it('has 10 tap-only questions across 3 rounds', () => {
    expect(ROUND_1_QUESTIONS).toHaveLength(4);
    expect(ROUND_2_QUESTIONS).toHaveLength(4);
    expect(ROUND_3_QUESTIONS).toHaveLength(2);
    expect(QUESTIONS).toHaveLength(10);
  });

  it('has expected option counts and exactly one ideal option per question', () => {
    for (const q of ROUND_1_QUESTIONS) {
      expect(q.options).toHaveLength(4);
      expect(q.options.filter((o) => o.category === 'ideal')).toHaveLength(1);
      expect(q.options[q.correctIndex].category).toBe('ideal');
    }
    for (const q of ROUND_2_QUESTIONS) {
      expect(q.options).toHaveLength(2);
      expect(q.options.filter((o) => o.category === 'ideal')).toHaveLength(1);
      expect(q.options[q.correctIndex].category).toBe('ideal');
    }
    for (const q of ROUND_3_QUESTIONS) {
      expect(q.options).toHaveLength(4);
      expect(q.options.filter((o) => o.category === 'ideal')).toHaveLength(1);
      expect(q.options[q.correctIndex].category).toBe('ideal');
    }
  });

  it('varies correctIndex across rounds so answers are not predictable by position', () => {
    const r1Indices = new Set(ROUND_1_QUESTIONS.map((q) => q.correctIndex));
    const r2Indices = new Set(ROUND_2_QUESTIONS.map((q) => q.correctIndex));
    const r3Indices = new Set(ROUND_3_QUESTIONS.map((q) => q.correctIndex));
    expect(r1Indices.size).toBeGreaterThan(1);
    expect(r2Indices.size).toBe(2);
    expect(r3Indices.size).toBe(2);
  });
});

describe('scoring', () => {
  it('computes Round 1, 2, and 3 points with speed bonuses', () => {
    expect(calculateOptionPoints(1, false, 2000, 25).total).toBe(0);
    expect(calculateOptionPoints(1, true, 0, 25).total).toBe(150);
    expect(calculateOptionPoints(1, true, 25000, 25).total).toBe(100);

    expect(calculateOptionPoints(2, true, 0, 25).total).toBe(160);
    expect(calculateOptionPoints(2, true, 25000, 25).total).toBe(120);

    expect(calculateOptionPoints(3, true, 0, 30).total).toBe(300);
    expect(calculateOptionPoints(3, true, 30000, 30).total).toBe(200);
  });

  it('computes final nominations properly', () => {
    const players: Array<PlayerRecord & { uid: string }> = [
      {
        uid: 'u1',
        name: 'Айгерім',
        score: 900,
        online: true,
        joinedAt: 1,
        stats: { totalCorrect: 8, totalCorrectTimeMs: 40000, r3Correct: 1, r3Score: 250 },
      },
      {
        uid: 'u2',
        name: 'Данияр',
        score: 880,
        online: true,
        joinedAt: 2,
        stats: { totalCorrect: 6, totalCorrectTimeMs: 18000, r3Correct: 2, r3Score: 540 },
      },
    ];

    const noms = computeNominations(players);
    expect(noms.find((n) => n.id === 'accurate')?.winnerUid).toBe('u1');
    expect(noms.find((n) => n.id === 'lightning')?.winnerUid).toBe('u2');
    expect(noms.find((n) => n.id === 'compensation')?.winnerUid).toBe('u2');
  });
});
