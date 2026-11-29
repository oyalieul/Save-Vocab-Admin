import React, { useMemo } from 'react';
import { X, Calendar, Cpu, Activity } from 'lucide-react';
import { TokenUsageRecord, AIModelPricing } from '../types';
import { calculateRowCostForRecord, formatCurrency, formatBDT, formatTokensOrNotFound } from '../services/pricing';
import { ACTION_TYPE_LABELS } from '../services/mockData';

interface UserDetailDrawerProps {
  userName: string | null;
  userId: string | null;
  onClose: () => void;
  records: TokenUsageRecord[];
  models: AIModelPricing[];
  defaultModelId: string;
  usdToBdtRate?: number;
}

export const UserDetailDrawer: React.FC<UserDetailDrawerProps> = ({
  userName,
  userId,
  onClose,
  records,
  models,
  defaultModelId,
  usdToBdtRate = 121.50,
}) => {
  if (!userName) return null;

  const userLogs = useMemo(() => {
    return records
      .filter((r) => (r.userName && r.userName === userName) || (userId && r.userId === userId))
      .map((r) => {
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
          isUsingDefault: calc.isUsingDefault,
        };
      })
      .sort((a, b) => {
        const timeA = a.timestamp ? a.timestamp.getTime() : 0;
        const timeB = b.timestamp ? b.timestamp.getTime() : 0;
        return timeB - timeA;
      });
  }, [userName, userId, records, models, defaultModelId]);

  const stats = useMemo(() => {
    let inTok = 0;
    let outTok = 0;
    let totTok = 0;
    let totCost = 0;

    for (const l of userLogs) {
      inTok += l.inputTokens ?? 0;
      outTok += l.outputTokens ?? 0;
      totTok += l.totalTokens ?? 0;
      totCost += l.costs.totalTokenCost;
    }

    return {
      inputTokens: inTok,
      outputTokens: outTok,
      totalTokens: totTok,
      totalCost: totCost,
      eventCount: userLogs.length,
    };
  }, [userLogs]);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-xs">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{userName}</h2>
              <p className="text-xs text-slate-500 font-mono">
                ID: {userId || 'not found'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* Summary Stat Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <span className="text-[11px] font-semibold text-slate-500 block">Total Tokens</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatTokensOrNotFound(stats.totalTokens)}
              </span>
              <div className="text-[10px] text-slate-400 mt-1 flex justify-between font-mono">
                <span>In: {formatTokensOrNotFound(stats.inputTokens)}</span>
                <span>Out: {formatTokensOrNotFound(stats.outputTokens)}</span>
              </div>
            </div>

            <div className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-xl">
              <span className="text-[11px] font-semibold text-indigo-700 block">
                Total Calculated Cost
              </span>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                  {formatCurrency(stats.totalCost)}
                </span>
                <span className="text-xs font-semibold text-emerald-800/80 font-mono tabular-nums">
                  ({formatBDT(stats.totalCost, usdToBdtRate)})
                </span>
              </div>
              <div className="text-[10px] text-indigo-500 mt-1">
                {stats.eventCount} total requests
              </div>
            </div>
          </div>

          {/* User's Token Usage Timeline */}
          <div>
            <h3 className="font-bold text-slate-800 text-xs mb-3 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-indigo-600" />
              <span>Token Usage History ({userLogs.length} events)</span>
            </h3>

            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {userLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors text-xs"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-900">
                      {log.actionType ? (ACTION_TYPE_LABELS[log.actionType] || log.actionType) : 'not found'}
                    </span>
                    <div className="text-right">
                      <span className="font-bold font-mono tabular-nums text-emerald-700">
                        {formatCurrency(log.costs.totalTokenCost)}
                      </span>
                      <span className="text-[10px] text-emerald-800/80 font-medium ml-1">
                        ({formatBDT(log.costs.totalTokenCost, usdToBdtRate)})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-slate-500 text-[11px] mb-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {log.timestamp ? log.timestamp.toLocaleString() : 'not found'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatTokensOrNotFound(log.inputTokens)} in · {formatTokensOrNotFound(log.outputTokens)} out
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px]">
                    <span className={`flex items-center gap-1 ${log.isUsingDefault ? 'text-amber-800 italic' : 'font-mono text-slate-600'}`}>
                      <Cpu className="w-3 h-3 text-slate-400" />
                      {log.modelDisplay}
                    </span>
                    <span className="font-mono text-slate-500">
                      In: {formatCurrency(log.costs.inputTokenCost)} ({formatBDT(log.costs.inputTokenCost, usdToBdtRate)}) · Out: {formatCurrency(log.costs.outputTokenCost)} ({formatBDT(log.costs.outputTokenCost, usdToBdtRate)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};
