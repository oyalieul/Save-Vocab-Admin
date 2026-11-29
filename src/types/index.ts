export interface TokenUsageRecord {
  id: string;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  actionType?: string | null;
  modelName?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  timestamp?: Date | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  totalTokensUsed?: number;
  totalRequests?: number;
}

export interface AIModelPricing {
  id: string;
  name: string;
  provider: 'Google' | 'OpenAI' | 'Anthropic' | 'DeepSeek' | 'Custom';
  inputPricePerMillion: number; // e.g. 0.10 for $0.10 per 1M tokens
  outputPricePerMillion: number; // e.g. 0.40 for $0.40 per 1M tokens
  isDefault?: boolean;
  docPath?: string;
  updatedBy?: string;
  description?: string;
}

export interface CalculatedRowCost {
  inputTokenCost: number;
  outputTokenCost: number;
  totalTokenCost: number;
}

export interface TableFilterState {
  searchQuery: string;
  selectedUsers: string[];
  selectedActions: string[];
  selectedMonth: string | null; // e.g. '2026-10' (YYYY-MM)
  minTokens: number | null;
  maxTokens: number | null;
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  minCost: number | null;
  maxCost: number | null;
}

export type SortField = 
  | 'userName'
  | 'actionType'
  | 'modelName'
  | 'timestamp'
  | 'inputTokens'
  | 'outputTokens'
  | 'totalTokens'
  | 'inputTokenCost'
  | 'outputTokenCost'
  | 'totalTokenCost';

export type SortDirection = 'asc' | 'desc';

export interface FirebaseConnectionConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  usersCollectionName?: string;
  tokenUsageSubcollectionName?: string;
}

export interface GlobalCachePreposition {
  preposition?: string;
  meaning?: string;
  example?: string;
}

export interface GlobalCacheTranslation {
  language?: string;
  translation?: string;
}

export interface GlobalCacheVerbForms {
  present?: string;
  past?: string;
  pastParticiple?: string;
  [key: string]: unknown;
}

export interface GlobalCacheWordFamilyItem {
  word?: string;
  definition?: string;
  example?: string;
}

export interface GlobalCacheWordFamily {
  root?: {
    word?: string;
    definition?: string;
  } | null;
  noun?: GlobalCacheWordFamilyItem[] | null;
  verb?: GlobalCacheWordFamilyItem[] | null;
  adjective?: GlobalCacheWordFamilyItem[] | null;
  adverb?: GlobalCacheWordFamilyItem[] | null;
  conjunction?: GlobalCacheWordFamilyItem[] | null;
  interjection?: GlobalCacheWordFamilyItem[] | null;
  preposition?: GlobalCacheWordFamilyItem[] | null;
  pronoun?: GlobalCacheWordFamilyItem[] | null;
  [key: string]: unknown;
}

export interface GlobalCacheEntry {
  id: string;
  folder: 'word' | 'phrase';
  docPath: string;
  word: string;
  category: string;
  pronunciation?: string;
  partOfSpeech?: string;
  definition?: string;
  example?: string;
  synonym?: string | string[];
  antonym?: string | string[];
  connotation?: string;
  usageNote?: string;
  collocations?: string[];
  registers?: string[];
  prepositions?: GlobalCachePreposition[];
  translations?: GlobalCacheTranslation[];
  verbForms?: GlobalCacheVerbForms | null;
  wordFamily?: GlobalCacheWordFamily | null;
  extraFields?: Record<string, unknown>;
}

