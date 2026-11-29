import { AIModelPricing, CalculatedRowCost } from '../types';

const LOCAL_STORAGE_BDT_RATE_KEY = 'save_vocab_usd_to_bdt_rate_v1';

export const DEFAULT_USD_TO_BDT_RATE = 121.50;

const EMPTY_FALLBACK_MODEL: AIModelPricing = {
  id: '',
  name: 'No model configured',
  provider: 'Custom',
  inputPricePerMillion: 0,
  outputPricePerMillion: 0,
};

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
  const defaultModel = models.find((m) => m.id === defaultModelId) || models[0] || EMPTY_FALLBACK_MODEL;
  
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
