export type RoomStatus =
  | 'lobby'
  | 'round_intro'
  | 'question'
  | 'reveal'
  | 'podium';

export type RoundNumber = 1 | 2 | 3;

export type LanguagePair = 'RU → KZ' | 'EN → KZ';

export type OptionCategory =
  | 'ideal'
  | 'no_compression'
  | 'over_compression'
  | 'distorted'
  | 'literal_calque'
  | 'fact_missing';

export interface QuestionOption {
  text: string;
  category: OptionCategory;
  categoryLabel: string;
}

export interface QuizQuestion {
  id: string;
  round: RoundNumber;
  questionIndex: number;
  languagePair: LanguagePair;
  durationSec: number;
  sourceText: string;
  options: QuestionOption[];
  correctIndex: number;
  method: string;
  explanation: string;
  requiredFact?: string;
}

export interface PlayerStats {
  totalCorrect: number;
  totalCorrectTimeMs: number;
  r3Correct: number;
  r3Score: number;
}

export interface PlayerRecord {
  name: string;
  score: number;
  online: boolean;
  joinedAt: number;
  stats: PlayerStats;
}

export interface SubmissionRecord {
  optionIndex: number;
  elapsedMs: number;
  submittedAt: number;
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
  scored?: Record<string, boolean>;
  lastRoundDeltas?: Record<string, Record<string, RoundDeltaRecord>>;
}

export interface NominationCard {
  id: 'accurate' | 'lightning' | 'compensation';
  title: string;
  subtitle: string;
  winnerUid: string | null;
  winnerName: string | null;
  metricLabel: string;
}
