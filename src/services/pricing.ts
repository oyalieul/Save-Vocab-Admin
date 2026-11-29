import { AIModelPricing, CalculatedRowCost } from '../types';

export const DEFAULT_AI_MODELS: AIModelPricing[] = [
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    provider: 'Google',
    inputPricePerMillion: 0.10, // $0.10 per 1M tokens
    outputPricePerMillion: 0.40, // $0.40 per 1M tokens
    description: 'Ultra-fast multimodal model, great for real-time vocab lookups'
  },
  {
    id: 'gemini-1.5-flash',
    name: 'Gemini 1.5 Flash',
    provider: 'Google',
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.30,
    description: 'Lightweight high-speed model with long context window'
  },
  {
    id: 'gemini-1.5-pro',
    name: 'Gemini 1.5 Pro',
    provider: 'Google',
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.00,
    description: 'Advanced reasoning model for complex grammar analysis'
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o mini',
    provider: 'OpenAI',
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.60,
    description: 'Cost-efficient intelligence for everyday vocab generation'
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    inputPricePerMillion: 2.50,
    outputPricePerMillion: 10.00,
    description: 'Flagship high-intelligence model'
  },
  {
    id: 'claude-3.5-haiku',
    name: 'Claude 3.5 Haiku',
    provider: 'Anthropic',
    inputPricePerMillion: 0.80,
    outputPricePerMillion: 4.00,
    description: 'Fast, compact model with human-like linguistic quality'
  },
  {
    id: 'claude-3.5-sonnet',
    name: 'Claude 3.5 Sonnet',
    provider: 'Anthropic',
    inputPricePerMillion: 3.00,
    outputPricePerMillion: 15.00,
    description: 'State-of-the-art reasoning and nuance'
  },
  {
    id: 'deepseek-v3',
    name: 'DeepSeek V3',
    provider: 'DeepSeek',
    inputPricePerMillion: 0.14,
    outputPricePerMillion: 0.28,
    description: 'High-performance cost-optimized model'
  }
];

const LOCAL_STORAGE_MODELS_KEY = 'save_vocab_ai_models_v2';
const LOCAL_STORAGE_DEFAULT_MODEL_KEY = 'save_vocab_default_model_id_v2';
const LOCAL_STORAGE_BDT_RATE_KEY = 'save_vocab_usd_to_bdt_rate_v1';

export const DEFAULT_USD_TO_BDT_RATE = 121.50;

export function loadSavedModels(): AIModelPricing[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_MODELS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load custom models from localStorage:', e);
  }
  return DEFAULT_AI_MODELS;
}

export function saveModelsList(models: AIModelPricing[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_MODELS_KEY, JSON.stringify(models));
  } catch (e) {
    console.error('Failed to save models to localStorage:', e);
  }
}

export function loadDefaultModelId(models: AIModelPricing[]): string {
  try {
    const savedId = localStorage.getItem(LOCAL_STORAGE_DEFAULT_MODEL_KEY);
    if (savedId && models.some(m => m.id === savedId)) {
      return savedId;
    }
  } catch (e) {
    console.error('Failed to load default model ID:', e);
  }
  return models[0]?.id || DEFAULT_AI_MODELS[0].id;
}

export function saveDefaultModelId(modelId: string): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_DEFAULT_MODEL_KEY, modelId);
  } catch (e) {
    console.error('Failed to save default model ID:', e);
  }
}

export function loadUsdToBdtRate(): number {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_BDT_RATE_KEY);
    if (saved) {
      const num = parseFloat(saved);
      if (!isNaN(num) && num > 0) {
        return num;
      }
    }
  } catch (e) {
    console.error('Failed to load BDT exchange rate:', e);
  }
  return DEFAULT_USD_TO_BDT_RATE;
}

export function saveUsdToBdtRate(rate: number): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_BDT_RATE_KEY, rate.toString());
  } catch (e) {
    console.error('Failed to save BDT rate to localStorage:', e);
  }
}

/**
 * Attempts to fetch live USD to BDT exchange rate from open API
 */
export async function fetchLiveUsdToBdtRate(): Promise<{ rate: number; success: boolean; date?: string }> {
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!response.ok) throw new Error('Network error');
    const data = await response.json();
    if (data && data.rates && typeof data.rates.BDT === 'number') {
      const liveRate = data.rates.BDT;
      saveUsdToBdtRate(liveRate);
      return {
        rate: liveRate,
        success: true,
        date: data.time_last_update_utc || new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('Could not fetch automatic exchange rate, using stored rate:', err);
  }
  return {
    rate: loadUsdToBdtRate(),
    success: false,
  };
}

/**
 * Finds model pricing by matching against id or normalized name
 */
export function findModelPricing(
  modelName: string | undefined | null,
  models: AIModelPricing[]
): AIModelPricing | null {
  if (!modelName) return null;
  const clean = modelName.trim().toLowerCase();
  if (!clean) return null;

  // 1. Direct ID match
  const byId = models.find((m) => m.id.toLowerCase() === clean);
  if (byId) return byId;

  // 2. Direct Name match
  const byName = models.find((m) => m.name.toLowerCase() === clean);
  if (byName) return byName;

  // 3. Strip prefixes like "models/" or "google/"
  const stripped = clean.replace(/^(models\/|google\/|openai\/|anthropic\/)/, '');
  const byStripped = models.find(
    (m) =>
      m.id.toLowerCase() === stripped ||
      m.name.toLowerCase() === stripped
  );
  if (byStripped) return byStripped;

  // 4. Normalized without hyphens or spaces
  const normalizedClean = clean.replace(/[-_.\s]/g, '');
  const byNormalized = models.find(
    (m) =>
      m.id.toLowerCase().replace(/[-_.\s]/g, '') === normalizedClean ||
      m.name.toLowerCase().replace(/[-_.\s]/g, '') === normalizedClean
  );
  if (byNormalized) return byNormalized;

  return null;
}

/**
 * Calculates inputTokenCost, outputTokenCost, and totalTokenCost for a specific row.
 * 
 * CRITICAL RULE:
 * 1. If modelName is found in Firestore, put that exact modelName in the table!
 * 2. Only if modelName field or value is missing, show "not found, using default".
 * 3. In both cases, if the model isn't configured in the pricing list, use default model pricing to calculate.
 */
export function calculateRowCostForRecord(
  inputTokens: number | null | undefined,
  outputTokens: number | null | undefined,
  modelName: string | null | undefined,
  models: AIModelPricing[],
  defaultModelId: string
): CalculatedRowCost & {
  isUsingDefault: boolean;
  resolvedModel: AIModelPricing;
  modelDisplay: string;
} {
  const defaultModel = models.find((m) => m.id === defaultModelId) || models[0] || DEFAULT_AI_MODELS[0];
  
  const inTokens = typeof inputTokens === 'number' && !isNaN(inputTokens) ? Math.max(0, inputTokens) : 0;
  const outTokens = typeof outputTokens === 'number' && !isNaN(outputTokens) ? Math.max(0, outputTokens) : 0;

  const rawModelName = (modelName !== null && modelName !== undefined) ? String(modelName).trim() : '';

  let isUsingDefault = false;
  let resolvedModel = defaultModel;
  let modelDisplay = '';

  if (!rawModelName) {
    // Only if modelName was not found in Firestore!
    isUsingDefault = true;
    resolvedModel = defaultModel;
    modelDisplay = 'not found, using default';
  } else {
    // Found in Firestore -> Put the exact value in table!
    modelDisplay = rawModelName;
    const matched = findModelPricing(rawModelName, models);
    if (matched) {
      isUsingDefault = false;
      resolvedModel = matched;
    } else {
      // Model name exists in Firestore, but its specific pricing is not in the custom list yet -> calculate using default model rate
      isUsingDefault = true;
      resolvedModel = defaultModel;
    }
  }

  const inRate = resolvedModel.inputPricePerMillion / 1_000_000;
  const outRate = resolvedModel.outputPricePerMillion / 1_000_000;

  const inputTokenCost = inTokens * inRate;
  const outputTokenCost = outTokens * outRate;
  const totalTokenCost = inputTokenCost + outputTokenCost;

  return {
    inputTokenCost,
    outputTokenCost,
    totalTokenCost,
    isUsingDefault,
    resolvedModel,
    modelDisplay,
  };
}

/**
 * Formats a monetary cost in USD
 */
export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return 'not found';
  if (amount === 0) return '$0.00';
  if (amount < 0.0001) {
    return `$${amount.toFixed(6)}`;
  }
  if (amount < 0.01) {
    return `$${amount.toFixed(5)}`;
  }
  if (amount < 1) {
    return `$${amount.toFixed(4)}`;
  }
  return `$${amount.toFixed(3)}`;
}

/**
 * Formats monetary cost in BDT (Bangladeshi Taka)
 */
export function formatBDT(amountInUSD: number | null | undefined, exchangeRate: number): string {
  if (amountInUSD === null || amountInUSD === undefined || isNaN(amountInUSD)) return 'not found';
  const bdt = amountInUSD * exchangeRate;
  if (bdt === 0) return '৳0.00';
  if (bdt < 0.01) return `৳${bdt.toFixed(4)}`;
  if (bdt < 1) return `৳${bdt.toFixed(3)}`;
  return `৳${bdt.toFixed(2)}`;
}

/**
 * Formats tokens count with commas or shows "not found"
 */
export function formatTokensOrNotFound(num: number | null | undefined): string {
  if (num === null || num === undefined || isNaN(num)) {
    return 'not found';
  }
  return new Intl.NumberFormat('en-US').format(Math.round(num));
}

/**
 * Standard tokens formatter with commas
 */
export function formatTokens(num: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(num));
}

/**
 * Fallback display helper for any generic text field
 */
export function formatTextOrNotFound(text: string | null | undefined): string {
  if (!text || !text.trim()) {
    return 'not found';
  }
  return text.trim();
}
