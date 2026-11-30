const WORD_CHAR_PATTERN = /[a-zA-Zа-яА-ЯәіңғүұқөһӘІҢҒҮҰҚӨҺ0-9]/;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  return trimmed
    .split(/\s+/)
    .filter((token) => WORD_CHAR_PATTERN.test(token)).length;
}

export type WordLimitStatus = 'empty' | 'ok' | 'near' | 'exceeded';

export function getWordLimitStatus(count: number, limit: number): WordLimitStatus {
  if (count === 0) return 'empty';
  if (count > limit) return 'exceeded';
  if (count >= Math.max(1, limit - 1)) return 'near';
  return 'ok';
}
