import React from 'react';
import { DollarSign, Layers, Users, Activity, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { formatCurrency, formatBDT, formatTokens } from '../services/pricing';

interface MetricCardsProps {
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  totalCost: number;
  totalInputCost: number;
  totalOutputCost: number;
  eventCount: number;
  userCount: number;
  usdToBdtRate: number;
}

export const MetricCards: React.FC<MetricCardsProps> = ({
  totalInputTokens,
  totalOutputTokens,
  totalTokens,
  totalCost,
  totalInputCost,
  totalOutputCost,
  eventCount,
  userCount,
  usdToBdtRate,
}) => {
  const avgTokensPerEvent = eventCount > 0 ? Math.round(totalTokens / eventCount) : 0;
  const avgCostPerUser = userCount > 0 ? totalCost / userCount : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Token Usage */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Total Tokens Consumed
          </span>
          <Layers className="w-4 h-4 text-slate-400" />
        </div>
        <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
          {formatTokens(totalTokens)}
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
          <span className="flex items-center gap-1 text-emerald-700">
            <ArrowDownRight className="w-3 h-3 text-emerald-600" />
            In: {formatTokens(totalInputTokens)}
          </span>
          <span className="flex items-center gap-1 text-indigo-700">
            <ArrowUpRight className="w-3 h-3 text-indigo-600" />
            Out: {formatTokens(totalOutputTokens)}
          </span>
        </div>
      </div>

      {/* 2. Total Token Cost (USD & BDT) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Total Cost (USD / BDT)
          </span>
          <DollarSign className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl font-bold text-emerald-700 font-mono tabular-nums tracking-tight">
            {formatCurrency(totalCost)}
          </span>
          <span className="text-sm font-semibold text-emerald-800/80 font-mono tabular-nums">
            ({formatBDT(totalCost, usdToBdtRate)})
          </span>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
          <span title="Input Token Cost">
            In: <strong className="text-slate-700">{formatCurrency(totalInputCost)}</strong>
          </span>
          <span title="Output Token Cost">
            Out: <strong className="text-slate-700">{formatCurrency(totalOutputCost)}</strong>
          </span>
        </div>
      </div>

      {/* 3. API Actions & Avg Tokens */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            API Operations Logged
          </span>
          <Activity className="w-4 h-4 text-indigo-600" />
        </div>
        <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
          {formatTokens(eventCount)}
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Avg / Operation:</span>
          <span className="font-mono tabular-nums font-semibold text-slate-700">
            {formatTokens(avgTokensPerEvent)} toks
          </span>
        </div>
      </div>

      {/* 4. Users & Avg Cost / User */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            Active Users
          </span>
          <Users className="w-4 h-4 text-violet-600" />
        </div>
        <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
          {userCount}
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Avg / User:</span>
          <span className="font-mono tabular-nums font-semibold text-emerald-700">
            {formatCurrency(avgCostPerUser)} ({formatBDT(avgCostPerUser, usdToBdtRate)})
          </span>
        </div>
      </div>
    </div>
  );
};
