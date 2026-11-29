import React, { useMemo } from 'react';
import { TrendingUp, Users, PieChart, Cpu } from 'lucide-react';
import { TokenUsageRecord, AIModelPricing } from '../types';
import { calculateRowCostForRecord, formatCurrency, formatBDT, formatTokensOrNotFound } from '../services/pricing';
import { ACTION_TYPE_LABELS } from '../services/mockData';

interface AnalyticsChartsProps {
  records: TokenUsageRecord[];
  models: AIModelPricing[];
  defaultModelId: string;
  usdToBdtRate?: number;
  onFilterByUser?: (userName: string) => void;
  onFilterByAction?: (actionType: string) => void;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({
  records,
  models,
  defaultModelId,
  usdToBdtRate = 121.50,
  onFilterByUser,
  onFilterByAction,
}) => {
  // Pre-calculate costs for each record using its own modelName (or default)
  const enriched = useMemo(() => {
    return records.map((r) => {
      const calc = calculateRowCostForRecord(
        r.inputTokens,
        r.outputTokens,
        r.modelName,
        models,
        defaultModelId
      );
      return {
        ...r,
        costs: calc,
        modelDisplay: calc.modelDisplay,
      };
    });
  }, [records, models, defaultModelId]);

  // Breakdown by Action Type
  const actionBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { actionType: string; count: number; totalTokens: number; totalCost: number; inputTokens: number; outputTokens: number }
    >();

    for (const r of enriched) {
      const actKey = r.actionType && r.actionType.trim() ? r.actionType.trim() : 'not found';
      const existing = map.get(actKey) || {
        actionType: actKey,
        count: 0,
        totalTokens: 0,
        totalCost: 0,
        inputTokens: 0,
        outputTokens: 0,
      };
      existing.count += 1;
      existing.totalTokens += r.totalTokens ?? 0;
      existing.totalCost += r.costs.totalTokenCost;
      existing.inputTokens += r.inputTokens ?? 0;
      existing.outputTokens += r.outputTokens ?? 0;
      map.set(actKey, existing);
    }

    const arr = Array.from(map.values());
    arr.sort((a, b) => b.totalCost - a.totalCost);
    return arr;
  }, [enriched]);

  // Total system cost for percentage calculation
  const totalSystemCost = useMemo(() => {
    return enriched.reduce((acc, curr) => acc + curr.costs.totalTokenCost, 0) || 0.000001;
  }, [enriched]);

  // Breakdown by Model Name
  const modelBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { modelName: string; count: number; totalTokens: number; totalCost: number }
    >();

    for (const r of enriched) {
      const modKey = r.modelDisplay;
      const existing = map.get(modKey) || {
        modelName: modKey,
        count: 0,
        totalTokens: 0,
        totalCost: 0,
      };
      existing.count += 1;
      existing.totalTokens += r.totalTokens ?? 0;
      existing.totalCost += r.costs.totalTokenCost;
      map.set(modKey, existing);
    }

    const arr = Array.from(map.values());
    arr.sort((a, b) => b.totalCost - a.totalCost);
    return arr;
  }, [enriched]);

  // Breakdown by User (Top 7 Consumers)
  const userBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { userName: string; count: number; totalTokens: number; totalCost: number }
    >();

    for (const r of enriched) {
      const uKey = r.userName && r.userName.trim() ? r.userName.trim() : 'not found';
      const existing = map.get(uKey) || {
        userName: uKey,
        count: 0,
        totalTokens: 0,
        totalCost: 0,
      };
      existing.count += 1;
      existing.totalTokens += r.totalTokens ?? 0;
      existing.totalCost += r.costs.totalTokenCost;
      map.set(uKey, existing);
    }

    const arr = Array.from(map.values());
    arr.sort((a, b) => b.totalCost - a.totalCost);
    return arr.slice(0, 7);
  }, [enriched]);

  // Daily Trend (Last 10 Days)
  const dailyTrend = useMemo(() => {
    const map = new Map<string, { dateStr: string; totalTokens: number; totalCost: number; count: number }>();

    for (const r of enriched) {
      if (!r.timestamp) continue;
      const dateKey = r.timestamp.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const existing = map.get(dateKey) || {
        dateStr: dateKey,
        totalTokens: 0,
        totalCost: 0,
        count: 0,
      };
      existing.totalTokens += r.totalTokens ?? 0;
      existing.totalCost += r.costs.totalTokenCost;
      existing.count += 1;
      map.set(dateKey, existing);
    }

    const arr = Array.from(map.values());
    return arr.slice(-10);
  }, [enriched]);

  const maxDailyCost = useMemo(() => {
    return Math.max(...dailyTrend.map((d) => d.totalCost), 0.0001);
  }, [dailyTrend]);

  return (
    <div className="space-y-6">
      {/* 3-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Action Type Cost Distribution */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-indigo-600" />
              <h3 className="font-bold text-slate-900 text-sm">
                Cost by Vocab Action
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {actionBreakdown.length} types
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {actionBreakdown.slice(0, 6).map((item) => {
              const percent = (item.totalCost / totalSystemCost) * 100;
              return (
                <div
                  key={item.actionType}
                  onClick={() => item.actionType !== 'not found' && onFilterByAction?.(item.actionType)}
                  className="group cursor-pointer hover:bg-slate-50 p-1.5 rounded-lg transition-colors"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 group-hover:text-indigo-600 truncate max-w-[130px]">
                      {ACTION_TYPE_LABELS[item.actionType] || item.actionType}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums">
                      <span className="text-slate-500 text-[11px]">
                        {formatTokensOrNotFound(item.totalTokens)}
                      </span>
                      <span className="font-bold text-emerald-700">
                        {formatCurrency(item.totalCost)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        ({formatBDT(item.totalCost, usdToBdtRate)})
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(percent, 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Model Cost & Token Distribution */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-slate-900 text-sm">
                Usage by Model
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {modelBreakdown.length} models
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {modelBreakdown.map((item) => {
              const percent = (item.totalCost / totalSystemCost) * 100;
              return (
                <div
                  key={item.modelName}
                  className="hover:bg-slate-50 p-1.5 rounded-lg transition-colors"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-semibold text-[11px] truncate max-w-[130px] ${item.modelName.includes('not found') ? 'text-amber-800 italic' : 'font-mono text-slate-800'}`}>
                      {item.modelName}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums">
                      <span className="text-slate-500 text-[11px]">
                        {formatTokensOrNotFound(item.totalTokens)}
                      </span>
                      <span className="font-bold text-emerald-700 text-[11px]">
                        {formatCurrency(item.totalCost)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        ({formatBDT(item.totalCost, usdToBdtRate)})
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(percent, 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Users by Token Spend */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-violet-600" />
              <h3 className="font-bold text-slate-900 text-sm">
                Top Users by Spend
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Ranked
            </span>
          </div>

          <div className="mt-4 space-y-2">
            {userBreakdown.slice(0, 5).map((user, idx) => {
              return (
                <div
                  key={user.userName}
                  onClick={() => user.userName !== 'not found' && onFilterByUser?.(user.userName)}
                  className="group cursor-pointer hover:bg-slate-50 p-2 rounded-lg border border-slate-100 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 text-center font-bold text-slate-400 text-[11px]">
                      #{idx + 1}
                    </span>
                    <div className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[10px] text-slate-700 shrink-0">
                      {user.userName.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-semibold text-slate-900 text-xs truncate group-hover:text-indigo-600">
                      {user.userName}
                    </span>
                  </div>

                  <div className="text-right shrink-0 font-mono tabular-nums text-xs">
                    <span className="font-bold text-emerald-700 block">
                      {formatCurrency(user.totalCost)}
                    </span>
                    <span className="text-[10px] text-emerald-800/80 font-medium block">
                      {formatBDT(user.totalCost, usdToBdtRate)}
                    </span>
                    <span className="text-slate-400 text-[10px] block">
                      {formatTokensOrNotFound(user.totalTokens)} toks
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Daily Token & Cost Trend Activity */}
      {dailyTrend.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-slate-900 text-sm">
                Daily Token Cost Trend
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Last {dailyTrend.length} days recorded
            </span>
          </div>

          <div className="mt-6 flex items-end justify-between gap-2 h-40 pt-6">
            {dailyTrend.map((day) => {
              const heightPct = Math.max((day.totalCost / maxDailyCost) * 100, 6);
              return (
                <div key={day.dateStr} className="flex-1 flex flex-col items-center gap-2 group">
                  <div className="text-[10px] font-mono tabular-nums opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap -mb-1 z-10">
                    {formatCurrency(day.totalCost)} ({formatBDT(day.totalCost, usdToBdtRate)})
                  </div>

                  <div className="w-full max-w-[48px] bg-slate-100 rounded-t-md h-full flex items-end overflow-hidden">
                    <div
                      className="w-full bg-indigo-500 group-hover:bg-indigo-600 transition-all rounded-t-md"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>

                  <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                    {day.dateStr}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
