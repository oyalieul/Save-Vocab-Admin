import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Sparkles,
  ArrowRightLeft,
  AlertCircle,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { AIModelPricing } from '../types';
import { fetchLiveUsdToBdtRate } from '../services/pricing';

interface ModelPricingPageProps {
  models: AIModelPricing[];
  modelsLoading: boolean;
  modelsError: string | null;
  onSaveModel: (input: {
    id?: string;
    docPath?: string;
    name: string;
    provider: AIModelPricing['provider'];
    inputPricePerMillion: number;
    outputPricePerMillion: number;
    description?: string;
    isDefault?: boolean;
  }) => Promise<void>;
  onDeleteModel: (model: AIModelPricing) => Promise<void>;
  onReloadModels: () => Promise<void>;
  defaultModelId: string;
  onSetDefaultModelId: (id: string) => Promise<void>;
  usdToBdtRate: number;
  onSetUsdToBdtRate: (rate: number) => void;
}

export const ModelPricingPage: React.FC<ModelPricingPageProps> = ({
  models,
  modelsLoading,
  modelsError,
  onSaveModel,
  onDeleteModel,
  onReloadModels,
  defaultModelId,
  onSetDefaultModelId,
  usdToBdtRate,
  onSetUsdToBdtRate,
}) => {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingModel, setEditingModel] = useState<AIModelPricing | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Form fields
  const [modelName, setModelName] = useState('');
  const [provider, setProvider] = useState<AIModelPricing['provider']>('Google');
  const [inputPrice, setInputPrice] = useState('0.10');
  const [outputPrice, setOutputPrice] = useState('0.40');
  const [description, setDescription] = useState('');

  // Mutation state
  const [isSavingModel, setIsSavingModel] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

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
    setEditingModel(null);
    setActionError(null);
    setActionSuccess(null);
    setModelName('');
    setProvider('Google');
    setInputPrice('0.10');
    setOutputPrice('0.40');
    setDescription('');
  };

  const handleStartEdit = (m: AIModelPricing) => {
    setEditingModel(m);
    setIsAddingNew(false);
    setActionError(null);
    setActionSuccess(null);
    setModelName(m.name);
    setProvider(m.provider);
    setInputPrice(m.inputPricePerMillion.toString());
    setOutputPrice(m.outputPricePerMillion.toString());
    setDescription(m.description || '');
  };

  const handleSubmitModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const inRate = parseFloat(inputPrice) || 0;
    const outRate = parseFloat(outputPrice) || 0;

    if (!modelName.trim()) return;

    setIsSavingModel(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      await onSaveModel({
        id: editingModel?.id,
        docPath: editingModel?.docPath,
        name: modelName.trim(),
        provider,
        inputPricePerMillion: inRate,
        outputPricePerMillion: outRate,
        description: description.trim() || 'AI model token pricing',
        isDefault: editingModel ? editingModel.isDefault : undefined,
      });
      const savedName = modelName.trim();
      setIsAddingNew(false);
      setEditingModel(null);
      setActionSuccess(`Saved "${savedName}" to Firestore (adminStuff/modelInfo).`);
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to save model to Firestore.');
    } finally {
      setIsSavingModel(false);
    }
  };

  const handleConfirmDelete = async (m: AIModelPricing) => {
    setIsSavingModel(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await onDeleteModel(m);
      setPendingDeleteId(null);
      setActionSuccess(`Removed "${m.name}" from Firestore.`);
      setTimeout(() => setActionSuccess(null), 3500);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to delete model from Firestore.');
    } finally {
      setIsSavingModel(false);
    }
  };

  const handleDefaultChange = async (id: string) => {
    setActionError(null);
    try {
      await onSetDefaultModelId(id);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update default model.');
    }
  };

  const combinedError = actionError || modelsError;
  const isPermissionError =
    !!combinedError &&
    (combinedError.toLowerCase().includes('permission') ||
      combinedError.toLowerCase().includes('insufficient'));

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
            Configure shared per-model token rates ($/1M tokens) stored in Firestore (<code className="font-mono text-slate-700">adminStuff/default/modelInfo</code>), live USD to BDT conversion, and default fallback.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Model</span>
        </button>
      </div>

      {/* Permission / Error Feedback */}
      {isPermissionError && (
        <div className="bg-white border border-amber-300 rounded-xl p-5 space-y-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold text-sm">Firestore Rules Required for adminStuff &amp; modelInfo</p>
              <p className="text-slate-600">
                Add these rules in Firebase Console → Firestore Database → Rules so admins can read and save shared model pricing:
              </p>
            </div>
          </div>
          <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto">
{`match /adminStuff/{document=**} {
  allow read: if request.auth != null;
  allow write: if isAdmin();
}

match /{path=**}/modelInfo/{modelId} {
  allow read: if request.auth != null;
  allow write: if isAdmin();
}`}
          </pre>
          <button
            type="button"
            onClick={onReloadModels}
            className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            Retry Loading Models
          </button>
        </div>
      )}

      {combinedError && !isPermissionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{combinedError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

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
              value={activeDefaultModel?.id || ''}
              onChange={(e) => handleDefaultChange(e.target.value)}
              disabled={models.length === 0 || isSavingModel}
              className="w-full bg-white border border-slate-300 text-slate-900 text-xs font-semibold rounded-lg focus:ring-2 focus:ring-indigo-500 px-3 py-2 cursor-pointer shadow-xs disabled:opacity-50"
            >
              {models.length === 0 ? (
                <option value="">No models saved in Firestore yet</option>
              ) : (
                models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.provider}) — ${m.inputPricePerMillion.toFixed(2)} in / ${m.outputPricePerMillion.toFixed(2)} out
                  </option>
                ))
              )}
            </select>
          </div>

          {activeDefaultModel ? (
            <div className="pt-2 border-t border-indigo-100/80 text-xs text-slate-600 flex items-center justify-between font-mono tabular-nums">
              <span>Rate: ${activeDefaultModel.inputPricePerMillion.toFixed(2)} in / ${activeDefaultModel.outputPricePerMillion.toFixed(2)} out</span>
              <span className="text-slate-500">
                (৳{(activeDefaultModel.inputPricePerMillion * usdToBdtRate).toFixed(1)} / ৳{(activeDefaultModel.outputPricePerMillion * usdToBdtRate).toFixed(1)} BDT)
              </span>
            </div>
          ) : (
            <div className="pt-2 border-t border-indigo-100/80 text-xs text-slate-500">
              Add a model below to configure your fallback pricing rate.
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
      {(isAddingNew || editingModel) && (
        <form onSubmit={handleSubmitModel} className="bg-white border-2 border-indigo-500 rounded-xl p-5 shadow-md space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-bold text-slate-900 text-sm">
              {isAddingNew ? 'Add New AI Model' : 'Edit Model Pricing'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsAddingNew(false);
                setEditingModel(null);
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
                placeholder="e.g. gemini-2.5-flash"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                disabled={isSavingModel}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as AIModelPricing['provider'])}
                disabled={isSavingModel}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="Google">Google (Gemini)</option>
                <option value="OpenAI">OpenAI (GPT)</option>
                <option value="Anthropic">Anthropic (Claude)</option>
                <option value="DeepSeek">DeepSeek</option>
                <option value="Custom">Other</option>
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
                  disabled={isSavingModel}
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
                  disabled={isSavingModel}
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
                disabled={isSavingModel}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSavingModel}
              onClick={() => {
                setIsAddingNew(false);
                setEditingModel(null);
              }}
              className="px-3.5 py-1.5 text-slate-700 hover:bg-slate-100 rounded-lg disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingModel}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-xs disabled:opacity-50"
            >
              {isSavingModel ? 'Saving...' : isAddingNew ? 'Save Model' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Configured Models List (strictly from Firestore adminStuff/.../modelInfo) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              All Configured AI Models ({models.length})
            </h3>
            <p className="text-xs text-slate-500">
              Synced live from Firestore <code className="font-mono text-slate-700 text-[11px]">adminStuff/.../modelInfo</code>. Any model saved here is shared across all users.
            </p>
          </div>
          <button
            type="button"
            onClick={onReloadModels}
            disabled={modelsLoading}
            className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1.5 font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${modelsLoading ? 'animate-spin text-indigo-600' : ''}`} />
            <span>Reload</span>
          </button>
        </div>

        {modelsLoading && models.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Loading models from Firestore...</span>
          </div>
        ) : models.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Cpu className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              No models saved in Firestore yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click <strong>Add Model</strong> above to save your first AI model inside <code className="font-mono bg-slate-100 px-1 rounded">adminStuff/default/modelInfo</code>.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {models.map((m) => {
              const isDefault = m.id === activeDefaultModel?.id;
              const isConfirmingDelete = pendingDeleteId === m.id;

              return (
                <div
                  key={m.docPath || m.id}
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{m.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium border border-slate-200">
                          {m.provider}
                        </span>
                        {isDefault && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold border border-indigo-200">
                            Active Fallback Default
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

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(m)}
                          disabled={isSavingModel}
                          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-md disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          disabled={isSavingModel}
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {!isDefault && (
                          <button
                            type="button"
                            onClick={() => handleDefaultChange(m.id)}
                            disabled={isSavingModel}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-md transition-colors disabled:opacity-50"
                            title="Set as Default Model for missing logs"
                          >
                            Make Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleStartEdit(m)}
                          disabled={isSavingModel}
                          title="Edit rates"
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors disabled:opacity-50"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(m.id)}
                          disabled={isSavingModel}
                          title="Delete model"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
