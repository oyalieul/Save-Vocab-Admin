import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Header,
} from './components/Header';
import {
  MetricCards,
} from './components/MetricCards';
import {
  TokenTable,
} from './components/TokenTable';
import {
  AnalyticsCharts,
} from './components/AnalyticsCharts';
import {
  ModelPricingPage,
} from './components/ModelPricingPage';
import {
  UserDetailDrawer,
} from './components/UserDetailDrawer';
import {
  TempPage,
} from './components/TempPage';
import {
  GlobalCachePage,
} from './components/GlobalCachePage';
import {
  LoginPage,
} from './components/LoginPage';
import {
  TokenUsageRecord,
  AIModelPricing,
  FirebaseConnectionConfig,
} from './types';
import {
  calculateRowCostForRecord,
  loadUsdToBdtRate,
  saveUsdToBdtRate,
  fetchLiveUsdToBdtRate,
} from './services/pricing';
import {
  getEffectiveFirebaseConfig,
  fetchLiveTokenLogs,
  subscribeToAuthChanges,
  signOutTempUser,
  isAuthorizedAdminUser,
  subscribeToModelInfo,
  fetchModelInfoList,
  saveModelInfoToFirestore,
  setDefaultModelInFirestore,
  deleteModelInfoFromFirestore,
} from './services/firebaseService';
import { User } from 'firebase/auth';
import { Table, AlertCircle, RefreshCw } from 'lucide-react';

export default function App() {
  // Navigation tab
  const [activeTab, setActiveTab] = useState<'overview' | 'logs' | 'analytics' | 'models' | 'globalCache' | 'temp'>('overview');

  // Shared AI Models pricing list fetched strictly from Firestore adminStuff/.../modelInfo
  const [models, setModels] = useState<AIModelPricing[]>([]);
  const [modelsLoading, setModelsLoading] = useState<boolean>(true);
  const [modelsError, setModelsError] = useState<string | null>(null);

  // Default AI Model Fallback derived from Firestore models list
  const defaultModelId = useMemo(() => {
    const explicit = models.find((m) => m.isDefault);
    return explicit?.id || models[0]?.id || '';
  }, [models]);

  // Exchange Rate (USD to BDT)
  const [usdToBdtRate, setUsdToBdtRate] = useState<number>(() => loadUsdToBdtRate());

  // Firestore records state — strictly real data from Firestore
  const [records, setRecords] = useState<TokenUsageRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Firebase Config
  const [config] = useState<FirebaseConnectionConfig | null>(() => getEffectiveFirebaseConfig());

  // Authentication state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!getEffectiveFirebaseConfig());
  const [authDeniedError, setAuthDeniedError] = useState<string | null>(null);

  // User Drawer state
  const [selectedUserDetail, setSelectedUserDetail] = useState<{
    name: string;
    id: string;
  } | null>(null);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    if (!config) {
      setAuthReady(true);
      setCurrentUser(null);
      return;
    }

    const unsubscribe = subscribeToAuthChanges(config, async (user) => {
      if (user && !isAuthorizedAdminUser(user)) {
        setAuthDeniedError(
          `Access denied. "${user.email || user.uid}" is not authorized to access the Save vocab Admin Panel.`
        );
        setCurrentUser(null);
        setAuthReady(true);
        try {
          await signOutTempUser(config);
        } catch (err) {
          console.error('Failed to sign out unauthorized user:', err);
        }
        return;
      }

      if (user) {
        setAuthDeniedError(null);
      }
      setCurrentUser(user);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [config]);

  // Fetch live exchange rate on load when signed in
  useEffect(() => {
    if (!currentUser) return;
    fetchLiveUsdToBdtRate().then((res) => {
      if (res && res.success && res.rate > 0) {
        setUsdToBdtRate(res.rate);
      }
    });
  }, [currentUser]);

  // Fetch real data from Firestore
  const loadData = useCallback(async (currentConfig: FirebaseConnectionConfig) => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const result = await fetchLiveTokenLogs(currentConfig);
      setRecords(result.records);
    } catch (err: any) {
      console.error('Failed to fetch from Firestore:', err);
      setFetchError(err.message || 'Failed to fetch token records from Firestore.');
      setRecords([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch token logs & subscribe to shared Firestore models when signed in
  useEffect(() => {
    if (!authReady) return;
    if (config && currentUser) {
      loadData(config);
      setModelsLoading(true);
      setModelsError(null);

      const unsubscribeModels = subscribeToModelInfo(
        config,
        (fetchedModels) => {
          setModels(fetchedModels);
          setModelsLoading(false);
          setModelsError(null);
        },
        (err) => {
          setModelsLoading(false);
          setModelsError(err.message || 'Failed to load models from Firestore.');
        }
      );

      return () => unsubscribeModels();
    } else {
      setRecords([]);
      setFetchError(null);
      setIsLoading(false);
      setModels([]);
      setModelsLoading(false);
      setModelsError(null);
    }
  }, [config, authReady, currentUser, loadData]);

  const handleSignOut = async () => {
    if (!config) return;
    try {
      await signOutTempUser(config);
      setSelectedUserDetail(null);
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  // Save new or edited model directly to Firestore adminStuff/default/modelInfo
  const handleSaveModelToFirestore = async (input: {
    id?: string;
    docPath?: string;
    name: string;
    provider: AIModelPricing['provider'];
    inputPricePerMillion: number;
    outputPricePerMillion: number;
    description?: string;
    isDefault?: boolean;
  }) => {
    if (!config) throw new Error('Firebase configuration missing.');
    await saveModelInfoToFirestore(
      config,
      input,
      models,
      currentUser?.email || currentUser?.uid || null
    );
  };

  // Delete model from Firestore adminStuff/.../modelInfo
  const handleDeleteModelFromFirestore = async (target: AIModelPricing) => {
    if (!config) throw new Error('Firebase configuration missing.');
    const remaining = models.filter((m) => (m.docPath || m.id) !== (target.docPath || target.id));
    await deleteModelInfoFromFirestore(config, target, remaining);
  };

  // Update Default Model flag in Firestore
  const handleSetDefaultModelId = async (id: string) => {
    if (!config) throw new Error('Firebase configuration missing.');
    await setDefaultModelInFirestore(config, id, models);
  };

  // Manual reload of model list
  const handleReloadModels = async () => {
    if (!config) return;
    setModelsLoading(true);
    setModelsError(null);
    try {
      const fetched = await fetchModelInfoList(config);
      setModels(fetched);
    } catch (err: any) {
      setModelsError(err?.message || 'Failed to reload models from Firestore.');
    } finally {
      setModelsLoading(false);
    }
  };

  // Handle Set Exchange Rate
  const handleSetUsdToBdtRate = (rate: number) => {
    setUsdToBdtRate(rate);
    saveUsdToBdtRate(rate);
  };

  // Handle Refresh Click
  const handleRefresh = () => {
    if (config) {
      loadData(config);
    }
  };

  // Compute aggregate statistics across all real records
  const summaryMetrics = useMemo(() => {
    let inTokens = 0;
    let outTokens = 0;
    let totTokens = 0;
    let inCost = 0;
    let outCost = 0;
    let totCost = 0;
    const usersSet = new Set<string>();

    for (const r of records) {
      inTokens += r.inputTokens ?? 0;
      outTokens += r.outputTokens ?? 0;
      totTokens += r.totalTokens ?? 0;
      if (r.userName && r.userName.trim()) {
        usersSet.add(r.userName.trim());
      }

      const costs = calculateRowCostForRecord(
        r.inputTokens,
        r.outputTokens,
        r.modelName,
        models,
        defaultModelId
      );
      inCost += costs.inputTokenCost;
      outCost += costs.outputTokenCost;
      totCost += costs.totalTokenCost;
    }

    return {
      totalInputTokens: inTokens,
      totalOutputTokens: outTokens,
      totalTokens: totTokens,
      totalCost: totCost,
      totalInputCost: inCost,
      totalOutputCost: outCost,
      eventCount: records.length,
      userCount: usersSet.size,
    };
  }, [records, models, defaultModelId]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Checking authentication...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        config={config}
        externalError={authDeniedError}
        onClearExternalError={() => setAuthDeniedError(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onRefreshData={handleRefresh}
        isRefreshing={isLoading}
        userLabel={currentUser.email || currentUser.displayName || currentUser.uid}
        onSignOut={handleSignOut}
      />

      {/* Main Page Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Fetch Error notice if any */}
        {fetchError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold block">Error Loading Records</span>
              <p className="mt-0.5 text-rose-800 leading-relaxed">{fetchError}</p>
            </div>
            <button
              onClick={handleRefresh}
              className="text-xs text-indigo-600 hover:underline font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {/* Tab 1: Dashboard / Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Metric Cards */}
            <MetricCards
              totalInputTokens={summaryMetrics.totalInputTokens}
              totalOutputTokens={summaryMetrics.totalOutputTokens}
              totalTokens={summaryMetrics.totalTokens}
              totalCost={summaryMetrics.totalCost}
              totalInputCost={summaryMetrics.totalInputCost}
              totalOutputCost={summaryMetrics.totalOutputCost}
              eventCount={summaryMetrics.eventCount}
              userCount={summaryMetrics.userCount}
              usdToBdtRate={usdToBdtRate}
            />

            {/* Visual Analytics */}
            <AnalyticsCharts
              records={records}
              models={models}
              defaultModelId={defaultModelId}
              usdToBdtRate={usdToBdtRate}
              onFilterByUser={(name) => {
                setSelectedUserDetail({ name, id: '' });
              }}
            />

            {/* Token Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Table className="w-4 h-4 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Token Usage Records & Cost Ledger
                  </h2>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                  {isLoading ? (
                    <span className="flex items-center gap-1 text-indigo-600">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Loading records...
                    </span>
                  ) : (
                    <span>{records.length} records loaded</span>
                  )}
                </div>
              </div>
              <TokenTable
                records={records}
                models={models}
                defaultModelId={defaultModelId}
                usdToBdtRate={usdToBdtRate}
                onSelectUserForDetail={(name, id) => setSelectedUserDetail({ name, id })}
              />
            </div>
          </div>
        )}

        {/* Tab 2: Full Token Usage Logs */}
        {activeTab === 'logs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Token Usage Logs
                </h2>
                <p className="text-xs text-slate-500">
                  Live tabular records queried directly from your database.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-500">
                {isLoading ? 'Querying...' : `${records.length} records`}
              </div>
            </div>
            <TokenTable
              records={records}
              models={models}
              defaultModelId={defaultModelId}
              usdToBdtRate={usdToBdtRate}
              onSelectUserForDetail={(name, id) => setSelectedUserDetail({ name, id })}
            />
          </div>
        )}

        {/* Tab 3: Cost Analytics */}
        {activeTab === 'analytics' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Token & Cost Analytics
              </h2>
              <p className="text-xs text-slate-500">
                Breakdowns by vocabulary action type, AI model spend, and top user consumers.
              </p>
            </div>
            <AnalyticsCharts
              records={records}
              models={models}
              defaultModelId={defaultModelId}
              usdToBdtRate={usdToBdtRate}
              onFilterByUser={(name) => {
                setSelectedUserDetail({ name, id: '' });
              }}
            />
          </div>
        )}

        {/* Tab 4: Dedicated Model Pricing Page */}
        {activeTab === 'models' && (
          <ModelPricingPage
            models={models}
            modelsLoading={modelsLoading}
            modelsError={modelsError}
            onSaveModel={handleSaveModelToFirestore}
            onDeleteModel={handleDeleteModelFromFirestore}
            onReloadModels={handleReloadModels}
            defaultModelId={defaultModelId}
            onSetDefaultModelId={handleSetDefaultModelId}
            usdToBdtRate={usdToBdtRate}
            onSetUsdToBdtRate={handleSetUsdToBdtRate}
          />
        )}

        {/* Tab 5: Global Cache */}
        {activeTab === 'globalCache' && (
          <GlobalCachePage config={config} />
        )}

        {/* Tab 6: Temporary Placeholder Page */}
        {activeTab === 'temp' && (
          <TempPage />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Save vocab Admin Panel · Token Usage & Cost Analytics</span>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Per-Row AI Model Pricing</span>
            <span>·</span>
            <span>(InputTokens/1M × InRate) + (OutputTokens/1M × OutRate)</span>
          </div>
        </div>
      </footer>

      {/* User Detail Inspector Drawer */}
      <UserDetailDrawer
        userName={selectedUserDetail?.name || null}
        userId={selectedUserDetail?.id || null}
        onClose={() => setSelectedUserDetail(null)}
        records={records}
        models={models}
        defaultModelId={defaultModelId}
        usdToBdtRate={usdToBdtRate}
      />
    </div>
  );
}
