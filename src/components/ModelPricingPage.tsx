import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  DollarSign,
  ArrowRightLeft,
  Check,
} from 'lucide-react';
import { AIModelPricing } from '../types';
import { DEFAULT_AI_MODELS, fetchLiveUsdToBdtRate } from '../services/pricing';

interface ModelPricingPageProps {
  models: AIModelPricing[];
  onSaveModels: (models: AIModelPricing[]) => void;
  defaultModelId: string;
  onSetDefaultModelId: (id: string) => void;
  usdToBdtRate: number;
  onSetUsdToBdtRate: (rate: number) => void;
}

export const ModelPricingPage: React.FC<ModelPricingPageProps> = ({
  models,
  onSaveModels,
  defaultModelId,
  onSetDefaultModelId,
  usdToBdtRate,
  onSetUsdToBdtRate,
}) => {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [modelName, setModelName] = useState('');
  const [provider, setProvider] = useState<'Google' | 'OpenAI' | 'Anthropic' | 'DeepSeek' | 'Custom'>('Google');
  const [inputPrice, setInputPrice] = useState('0.10');
  const [outputPrice, setOutputPrice] = useState('0.40');
  const [description, setDescription] = useState('');

  // Exchange rate state
  const [customRateInput, setCustomRateInput] = useState<string>(usdToBdtRate.toString());
  const [isFetchingRate, setIsFetchingRate] = useState<boolean>(false);
  const [rateFeedback, setRateFeedback] = useState<string | null>(null);

  useEffect(() => {
    setCustomRateInput(usdToBdtRate.toString());
  }, [usdToBdtRate]);

  // Attempt to fetch live exchange rate on mount
  useEffect(() => {
    async function checkRate() {
      setIsFetchingRate(true);
      const res = await fetchLiveUsdToBdtRate();
      setIsFetchingRate(false);
      if (res.success) {
        onSetUsdToBdtRate(res.rate);
        setCustomRateInput(res.rate.toString());
        setRateFeedback('Live rate fetched automatically.');
      }
    }
    checkRate();
  }, []);

  const handleManualRateSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(customRateInput);
    if (!isNaN(parsed) && parsed > 0) {
      onSetUsdToBdtRate(parsed);
      setRateFeedback('Exchange rate saved manually.');
      setTimeout(() => setRateFeedback(null), 3500);
    }
  };

  const handleFetchRateClick = async () => {
    setIsFetchingRate(true);
    setRateFeedback(null);
    const res = await fetchLiveUsdToBdtRate();
    setIsFetchingRate(false);
    if (res.success) {
      onSetUsdToBdtRate(res.rate);
      setCustomRateInput(res.rate.toString());
      setRateFeedback(`Live exchange rate updated: 1 USD = ${res.rate.toFixed(2)} BDT.`);
    } else {
      setRateFeedback('Automatic fetch not reachable. You can edit the exchange rate manually.');
    }
    setTimeout(() => setRateFeedback(null), 4500);
  };

  const activeDefaultModel = models.find((m) => m.id === defaultModelId) || models[0];

  const handleStartAdd = () => {
    setIsAddingNew(true);
    setEditingId(null);
    setModelName('');
    setProvider('Custom');
    setInputPrice('0.20');
    setOutputPrice('0.80');
    setDescription('');
  };

  const handleStartEdit = (m: AIModelPricing) => {
    setEditingId(m.id);
    setIsAddingNew(false);
    setModelName(m.name);
    setProvider(m.provider);
    setInputPrice(m.inputPricePerMillion.toString());
    setOutputPrice(m.outputPricePerMillion.toString());
    setDescription(m.description || '');
  };

  const handleSaveModel = (e: React.FormEvent) => {
    e.preventDefault();
    const inRate = parseFloat(inputPrice) || 0;
    const outRate = parseFloat(outputPrice) || 0;

    if (!modelName.trim()) return;

    if (isAddingNew) {
      const newModel: AIModelPricing = {
        id: `custom_${Date.now()}_${modelName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        name: modelName.trim(),
        provider,
        inputPricePerMillion: inRate,
        outputPricePerMillion: outRate,
        description: description.trim() || 'Custom AI model pricing',
        isCustom: true,
      };
      const updated = [newModel, ...models];
      onSaveModels(updated);
      setIsAddingNew(false);
    } else if (editingId) {
      const updated = models.map((m) => {
        if (m.id === editingId) {
          return {
            ...m,
            name: modelName.trim(),
            provider,
            inputPricePerMillion: inRate,
            outputPricePerMillion: outRate,
            description: description.trim(),
          };
        }
        return m;
      });
      onSaveModels(updated);
      setEditingId(null);
    }
  };

  const handleDelete = (id: string) => {
    if (models.length <= 1) {
      alert('You must have at least one AI model configured.');
      return;
    }
    const updated = models.filter((m) => m.id !== id);
    onSaveModels(updated);
    if (defaultModelId === id) {
      onSetDefaultModelId(updated[0].id);
    }
  };

  const handleResetToDefaults = () => {
    if (confirm('Reset all AI models to factory standard pricing? Custom models will be removed.')) {
      onSaveModels(DEFAULT_AI_MODELS);
      onSetDefaultModelId(DEFAULT_AI_MODELS[0].id);
      setIsAddingNew(false);
      setEditingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Heading */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              AI Models & Token Pricing
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Configure per-model token rates ($/1M tokens), live USD to BDT currency conversion, and default model fallback.
          </p>
        </div>

        <button
          onClick={handleStartAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Custom Model</span>
        </button>
      </div>

      {/* 2-Column Split: Default Model Selector & USD to BDT Currency Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Default Model Dropdown Card */}
        <div className="bg-gradient-to-br from-indigo-50/60 to-slate-50 border border-indigo-100 rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900">
                Default AI Model Fallback
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              When a token usage log record does not have a <code className="bg-white px-1 py-0.5 rounded text-slate-800 font-mono text-[11px] border border-indigo-200">modelName</code> in Firestore, the table displays <strong className="text-slate-900 font-semibold">&quot;not found, using default&quot;</strong> and calculates using this model.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Default Model:
            </label>
            <select
              value={defaultModelId}
              onChange={(e) => onSetDefaultModelId(e.target.value)}
              className="w-full bg-white border border-slate-300 text-slate-900 text-xs font-semibold rounded-lg focus:ring-2 focus:ring-indigo-500 px-3 py-2 cursor-pointer shadow-xs"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.provider}) — ${m.inputPricePerMillion.toFixed(2)} in / ${m.outputPricePerMillion.toFixed(2)} out
                </option>
              ))}
            </select>
          </div>

          {activeDefaultModel && (
            <div className="pt-2 border-t border-indigo-100/80 text-xs text-slate-600 flex items-center justify-between font-mono tabular-nums">
              <span>Rate: ${activeDefaultModel.inputPricePerMillion.toFixed(2)} in / ${activeDefaultModel.outputPricePerMillion.toFixed(2)} out</span>
              <span className="text-slate-500">
                (৳{(activeDefaultModel.inputPricePerMillion * usdToBdtRate).toFixed(1)} / ৳{(activeDefaultModel.outputPricePerMillion * usdToBdtRate).toFixed(1)} BDT)
              </span>
            </div>
          )}
        </div>

        {/* 2. USD to BDT Exchange Rate Settings Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  USD to BDT Exchange Rate
                </h2>
              </div>
              <button
                type="button"
                onClick={handleFetchRateClick}
                disabled={isFetchingRate}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isFetchingRate ? 'animate-spin' : ''}`} />
                <span>Fetch Live Rate</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              All costs across the table, totals, and metrics show both USD ($) and Bangladeshi Taka (৳). You can edit this rate manually anytime.
            </p>
          </div>

          <form onSubmit={handleManualRateSave} className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-2 text-slate-400 font-mono text-xs">1 USD =</span>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={customRateInput}
                onChange={(e) => setCustomRateInput(e.target.value)}
                placeholder="121.50"
                className="w-full pl-16 pr-12 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
              <span className="absolute right-3 top-2 text-slate-500 font-semibold text-xs">BDT</span>
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap"
            >
              Save Rate
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Current: <strong className="font-mono text-slate-800 tabular-nums">1 USD = {usdToBdtRate.toFixed(2)} BDT</strong>
            </span>
            {rateFeedback && (
              <span className="text-[11px] text-emerald-700 font-medium">
                {rateFeedback}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Model Form */}
      {(isAddingNew || editingId) && (
        <form onSubmit={handleSaveModel} className="bg-white border-2 border-indigo-500 rounded-xl p-5 shadow-md space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-bold text-slate-900 text-sm">
              {isAddingNew ? 'Add New AI Model' : 'Edit Model Pricing'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsAddingNew(false);
                setEditingId(null);
              }}
              className="text-slate-400 hover:text-slate-600"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Model Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Gemini 2.5 Flash"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="Google">Google (Gemini)</option>
                <option value="OpenAI">OpenAI (GPT)</option>
                <option value="Anthropic">Anthropic (Claude)</option>
                <option value="DeepSeek">DeepSeek</option>
                <option value="Custom">Custom / Other</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Input Rate ($ per 1M tokens) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-mono">$</span>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  placeholder="0.10"
                  value={inputPrice}
                  onChange={(e) => setInputPrice(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                ≈ ৳{((parseFloat(inputPrice) || 0) * usdToBdtRate).toFixed(2)} BDT
              </span>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Output Rate ($ per 1M tokens) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-mono">$</span>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  placeholder="0.40"
                  value={outputPrice}
                  onChange={(e) => setOutputPrice(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                ≈ ৳{((parseFloat(outputPrice) || 0) * usdToBdtRate).toFixed(2)} BDT
              </span>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-slate-700 font-semibold mb-1">Description / Notes</label>
              <input
                type="text"
                placeholder="e.g. Used for vocabulary word definition lookups"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsAddingNew(false);
                setEditingId(null);
              }}
              className="px-3.5 py-1.5 text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-xs"
            >
              {isAddingNew ? 'Add Model' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* 2. Configured Models Table / List */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              All Configured AI Models ({models.length})
            </h3>
            <p className="text-xs text-slate-500">
              The table matches each row&apos;s <code className="font-mono text-slate-700 text-[11px]">modelName</code> to these rates.
            </p>
          </div>
          <button
            onClick={handleResetToDefaults}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {models.map((m) => {
            const isDefault = m.id === defaultModelId;
            return (
              <div
                key={m.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isDefault ? 'bg-indigo-50/30' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs ${
                      isDefault
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    <Cpu className="w-4 h-4" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{m.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium border border-slate-200">
                        {m.provider}
                      </span>
                      {isDefault && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold border border-indigo-200">
                          Active Fallback Default
                        </span>
                      )}
                      {m.isCustom && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                          Custom
                        </span>
                      )}
                    </div>
                    {m.description && (
                      <p className="text-slate-500 text-xs mt-0.5">{m.description}</p>
                    )}
                  </div>
                </div>

                {/* Rates & Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-0 border-slate-100">
                  <div className="text-right font-mono tabular-nums text-xs">
                    <div>
                      In: <strong className="text-emerald-700">${m.inputPricePerMillion.toFixed(3)}</strong>{' '}
                      <span className="text-slate-400 text-[11px]">(৳{(m.inputPricePerMillion * usdToBdtRate).toFixed(2)})</span> / 1M
                    </div>
                    <div>
                      Out: <strong className="text-indigo-700">${m.outputPricePerMillion.toFixed(3)}</strong>{' '}
                      <span className="text-slate-400 text-[11px]">(৳{(m.outputPricePerMillion * usdToBdtRate).toFixed(2)})</span> / 1M
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isDefault && (
                      <button
                        onClick={() => onSetDefaultModelId(m.id)}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-md transition-colors"
                        title="Set as Default Model for missing logs"
                      >
                        Make Default
                      </button>
                    )}
                    <button
                      onClick={() => handleStartEdit(m)}
                      title="Edit rates"
                      className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {models.length > 1 && (
                      <button
                        onClick={() => handleDelete(m.id)}
                        title="Delete model"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
