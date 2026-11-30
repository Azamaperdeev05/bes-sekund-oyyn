export type RoomStatus =
  | 'lobby'
  | 'round_intro'
  | 'question'
  | 'voting'
  | 'reveal'
  | 'podium';

export type RoundNumber = 1 | 2 | 3;

export type LanguagePair = 'RU → KZ' | 'EN → KZ';

export type OptionCategory =
  | 'ideal'
  | 'no_compression'
  | 'over_compression'
  | 'distorted';

export interface Round1Option {
  text: string;
  category: OptionCategory;
  categoryLabel: string;
}

export interface Round1Question {
  id: string;
  round: 1;
  questionIndex: number;
  languagePair: LanguagePair;
  durationSec: number;
  sourceText: string;
  options: Round1Option[];
  correctIndex: number;
  method: string;
  explanation: string;
}

export interface OpenQuestion {
  id: string;
  round: 2 | 3;
  questionIndex: number;
  languagePair: LanguagePair;
  durationSec: number;
  wordLimit: number;
  sourceText: string;
  referenceAnswer: string;
  method: string;
  explanation: string;
  requiredFact?: string;
}

export type QuestionItem = Round1Question | OpenQuestion;

export interface PlayerStats {
  r1Correct: number;
  r1TotalTimeMs: number;
  openWordsTotal: number;
  openSubmissionsCount: number;
  votesReceived: number;
}

export interface PlayerRecord {
  name: string;
  score: number;
  online: boolean;
  joinedAt: number;
  stats: PlayerStats;
}

export interface SubmissionRecord {
  optionIndex?: number;
  text?: string;
  wordCount?: number;
  elapsedMs: number;
  submittedAt: number;
}

export interface VoteRecord {
  targetUid: string;
  rating?: number;
  votedAt: number;
}

export interface RoundDeltaRecord {
  delta: number;
  reason: string;
}

export interface RoomData {
  hostId: string;
  status: RoomStatus;
  round: RoundNumber;
  questionIndex: number;
  flatIndex: number;
  timerEndsAt: number;
  timerDurationSec: number;
  createdAt: number;
  players?: Record<string, PlayerRecord>;
  submissions?: Record<string, Record<string, SubmissionRecord>>;
  votes?: Record<string, Record<string, VoteRecord>>;
  expertPicks?: Record<string, string>;
  scored?: Record<string, boolean>;
  lastRoundDeltas?: Record<string, Record<string, RoundDeltaRecord>>;
}

export interface NominationCard {
  id: 'compact' | 'lightning' | 'audience';
  title: string;
  subtitle: string;
  winnerUid: string | null;
  winnerName: string | null;
  metricLabel: string;
}
