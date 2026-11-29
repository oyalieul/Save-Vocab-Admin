import React, { useState, useMemo } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Search,
  RotateCcw,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Calendar,
  ChevronDown,
  X,
} from 'lucide-react';
import {
  TokenUsageRecord,
  AIModelPricing,
  TableFilterState,
  SortField,
  SortDirection,
} from '../types';
import {
  calculateRowCostForRecord,
  formatCurrency,
  formatBDT,
  formatTokensOrNotFound,
} from '../services/pricing';
import { ACTION_TYPE_LABELS } from '../services/mockData';
import {
  UserFilterPopover,
  ActionFilterPopover,
  DateFilterPopover,
  NumberRangePopover,
} from './ColumnFilterPopover';

interface TokenTableProps {
  records: TokenUsageRecord[];
  models: AIModelPricing[];
  defaultModelId: string;
  usdToBdtRate: number;
  onSelectUserForDetail?: (userName: string, userId: string) => void;
}

export const TokenTable: React.FC<TokenTableProps> = ({
  records,
  models,
  defaultModelId,
  usdToBdtRate,
  onSelectUserForDetail,
}) => {
  // Filters state
  const [filters, setFilters] = useState<TableFilterState>({
    searchQuery: '',
    selectedUsers: [],
    selectedActions: [],
    selectedMonth: null,
    minTokens: null,
    maxTokens: null,
    startDate: null,
    endDate: null,
    minCost: null,
    maxCost: null,
  });

  // Sorting state
  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Available users for column filter popover
  const availableUsers = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.userName && r.userName.trim()) {
        set.add(r.userName.trim());
      } else {
        set.add('not found');
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  // Available actions for column filter popover
  const availableActions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.actionType && r.actionType.trim()) {
        set.add(r.actionType.trim());
      } else {
        set.add('not found');
      }
    });
    return Array.from(set).sort();
  }, [records]);

  // Available Months for Assistive Month Filter
  const availableMonthsList = useMemo(() => {
    const monthCounts = new Map<string, number>();

    records.forEach((r) => {
      if (r.timestamp && !isNaN(r.timestamp.getTime())) {
        const key = `${r.timestamp.getFullYear()}-${String(r.timestamp.getMonth() + 1).padStart(2, '0')}`;
        monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
      }
    });

    // Also include months of the current year (and previous year) so user can always pick any month
    const now = new Date();
    const currentYear = now.getFullYear();
    const years = new Set<number>([currentYear, currentYear - 1]);
    records.forEach((r) => {
      if (r.timestamp && !isNaN(r.timestamp.getTime())) {
        years.add(r.timestamp.getFullYear());
      }
    });

    const allKeys = new Set<string>(monthCounts.keys());
    years.forEach((yr) => {
      for (let m = 1; m <= 12; m++) {
        const key = `${yr}-${String(m).padStart(2, '0')}`;
        allKeys.add(key);
      }
    });

    const monthOptions = Array.from(allKeys).map((key) => {
      const [yrStr, moStr] = key.split('-');
      const yr = parseInt(yrStr, 10);
      const mo = parseInt(moStr, 10);
      const d = new Date(yr, mo - 1, 1);
      const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const shortLabel = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const count = monthCounts.get(key) || 0;
      return {
        key,
        label,
        shortLabel,
        year: yr,
        monthIndex: mo - 1,
        count,
      };
    });

    // Sort descending by date (most recent first)
    monthOptions.sort((a, b) => b.key.localeCompare(a.key));

    return monthOptions;
  }, [records]);

  // Top 5-6 months for assistive quick-filter pill buttons
  const topMonths = useMemo(() => {
    const withRecords = availableMonthsList.filter((m) => m.count > 0);
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const curMonth = availableMonthsList.find((m) => m.key === curKey);

    const set = new Map<string, (typeof availableMonthsList)[0]>();
    if (curMonth) {
      set.set(curMonth.key, curMonth);
    }
    withRecords.forEach((m) => set.set(m.key, m));

    for (const m of availableMonthsList) {
      if (set.size >= 5) break;
      set.set(m.key, m);
    }

    return Array.from(set.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [availableMonthsList]);

  // Selected Month display object
  const selectedMonthOption = useMemo(() => {
    if (!filters.selectedMonth) return null;
    return availableMonthsList.find((m) => m.key === filters.selectedMonth) || null;
  }, [filters.selectedMonth, availableMonthsList]);

  // Handle column header sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'userName' || field === 'actionType' || field === 'modelName'
          ? 'asc'
          : 'desc'
      );
    }
    setCurrentPage(1);
  };

  // Pre-calculate costs for each record based on THAT RECORD'S modelName (or default fallback)
  const recordsWithCosts = useMemo(() => {
    return records.map((record) => {
      const calculation = calculateRowCostForRecord(
        record.inputTokens,
        record.outputTokens,
        record.modelName,
        models,
        defaultModelId
      );
      return {
        ...record,
        costs: calculation,
        modelDisplay: calculation.modelDisplay,
        hasModelNameInDb: !!(record.modelName && record.modelName.trim()),
        isUsingDefault: calculation.isUsingDefault,
      };
    });
  }, [records, models, defaultModelId]);

  // Filter records
  const filteredRecords = useMemo(() => {
    return recordsWithCosts.filter((item) => {
      const displayName = item.userName?.trim() || 'not found';
      const displayAction = item.actionType?.trim() || 'not found';

      // Global Search
      if (filters.searchQuery.trim()) {
        const query = filters.searchQuery.toLowerCase();
        const matchesUser = displayName.toLowerCase().includes(query);
        const matchesAction =
          displayAction.toLowerCase().includes(query) ||
          (ACTION_TYPE_LABELS[displayAction] || '').toLowerCase().includes(query);
        const matchesModel = item.modelDisplay.toLowerCase().includes(query);
        const matchesEmail = (item.userEmail || '').toLowerCase().includes(query);
        const matchesId = item.id.toLowerCase().includes(query);
        if (!matchesUser && !matchesAction && !matchesModel && !matchesEmail && !matchesId) {
          return false;
        }
      }

      // User name filter (from column header)
      if (filters.selectedUsers.length > 0) {
        if (!filters.selectedUsers.includes(displayName)) {
          return false;
        }
      }

      // Action type filter (from column header)
      if (filters.selectedActions.length > 0) {
        if (!filters.selectedActions.includes(displayAction)) {
          return false;
        }
      }

      // Token range filters
      const totalTok = item.totalTokens ?? 0;
      if (filters.minTokens !== null && totalTok < filters.minTokens) {
        return false;
      }
      if (filters.maxTokens !== null && totalTok > filters.maxTokens) {
        return false;
      }

      // Cost range filters
      if (filters.minCost !== null && item.costs.totalTokenCost < filters.minCost) {
        return false;
      }
      if (filters.maxCost !== null && item.costs.totalTokenCost > filters.maxCost) {
        return false;
      }

      // Month filter (Assistive Month Name)
      if (filters.selectedMonth) {
        if (!item.timestamp) {
          return false;
        }
        const itemMonthKey = `${item.timestamp.getFullYear()}-${String(item.timestamp.getMonth() + 1).padStart(2, '0')}`;
        if (itemMonthKey !== filters.selectedMonth) {
          return false;
        }
      }

      // Date range filters
      if (item.timestamp) {
        if (filters.startDate) {
          const start = new Date(filters.startDate);
          start.setHours(0, 0, 0, 0);
          if (item.timestamp < start) return false;
        }
        if (filters.endDate) {
          const end = new Date(filters.endDate);
          end.setHours(23, 59, 59, 999);
          if (item.timestamp > end) return false;
        }
      } else if (filters.startDate || filters.endDate) {
        return false;
      }

      return true;
    });
  }, [recordsWithCosts, filters]);

  // Sort records
  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'userName': {
          const nameA = a.userName || 'not found';
          const nameB = b.userName || 'not found';
          comparison = nameA.localeCompare(nameB);
          break;
        }
        case 'actionType': {
          const actA = a.actionType || 'not found';
          const actB = b.actionType || 'not found';
          comparison = actA.localeCompare(actB);
          break;
        }
        case 'modelName':
          comparison = a.modelDisplay.localeCompare(b.modelDisplay);
          break;
        case 'timestamp': {
          const timeA = a.timestamp ? a.timestamp.getTime() : 0;
          const timeB = b.timestamp ? b.timestamp.getTime() : 0;
          comparison = timeA - timeB;
          break;
        }
        case 'inputTokens': {
          const inA = a.inputTokens ?? -1;
          const inB = b.inputTokens ?? -1;
          comparison = inA - inB;
          break;
        }
        case 'outputTokens': {
          const outA = a.outputTokens ?? -1;
          const outB = b.outputTokens ?? -1;
          comparison = outA - outB;
          break;
        }
        case 'totalTokens': {
          const totA = a.totalTokens ?? -1;
          const totB = b.totalTokens ?? -1;
          comparison = totA - totB;
          break;
        }
        case 'inputTokenCost':
          comparison = a.costs.inputTokenCost - b.costs.inputTokenCost;
          break;
        case 'outputTokenCost':
          comparison = a.costs.outputTokenCost - b.costs.outputTokenCost;
          break;
        case 'totalTokenCost':
          comparison = a.costs.totalTokenCost - b.costs.totalTokenCost;
          break;
        default:
          comparison = 0;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredRecords, sortField, sortDirection]);

  // Calculate filtered totals for summary row
  const filteredTotals = useMemo(() => {
    let inTokens = 0;
    let outTokens = 0;
    let totTokens = 0;
    let inCost = 0;
    let outCost = 0;
    let totCost = 0;

    for (const r of filteredRecords) {
      inTokens += r.inputTokens ?? 0;
      outTokens += r.outputTokens ?? 0;
      totTokens += r.totalTokens ?? 0;
      inCost += r.costs.inputTokenCost;
      outCost += r.costs.outputTokenCost;
      totCost += r.costs.totalTokenCost;
    }

    return {
      inputTokens: inTokens,
      outputTokens: outTokens,
      totalTokens: totTokens,
      inputTokenCost: inCost,
      outputTokenCost: outCost,
      totalTokenCost: totCost,
    };
  }, [filteredRecords]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, currentPage, pageSize]);

  // Check if any filter is active
  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.selectedUsers.length > 0 ||
    filters.selectedActions.length > 0 ||
    filters.selectedMonth !== null ||
    filters.minTokens !== null ||
    filters.maxTokens !== null ||
    filters.startDate !== null ||
    filters.endDate !== null ||
    filters.minCost !== null ||
    filters.maxCost !== null;

  const resetFilters = () => {
    setFilters({
      searchQuery: '',
      selectedUsers: [],
      selectedActions: [],
      selectedMonth: null,
      minTokens: null,
      maxTokens: null,
      startDate: null,
      endDate: null,
      minCost: null,
      maxCost: null,
    });
    setCurrentPage(1);
  };

  // CSV Export with USD and BDT
  const exportToCSV = () => {
    const headers = [
      'Log ID',
      'User Name',
      'User Email',
      'Action Type',
      'Model Name',
      'Timestamp',
      'Input Tokens',
      'Output Tokens',
      'Total Tokens',
      'Input Token Cost (USD)',
      'Input Token Cost (BDT)',
      'Output Token Cost (USD)',
      'Output Token Cost (BDT)',
      'Total Token Cost (USD)',
      'Total Token Cost (BDT)',
    ];

    const rows = sortedRecords.map((r) => [
      `"${r.id}"`,
      `"${r.userName || 'not found'}"`,
      `"${r.userEmail || 'not found'}"`,
      `"${r.actionType || 'not found'}"`,
      `"${r.modelDisplay}"`,
      `"${r.timestamp ? r.timestamp.toLocaleString() : 'not found'}"`,
      r.inputTokens ?? 'not found',
      r.outputTokens ?? 'not found',
      r.totalTokens ?? 'not found',
      r.costs.inputTokenCost.toFixed(6),
      (r.costs.inputTokenCost * usdToBdtRate).toFixed(4),
      r.costs.outputTokenCost.toFixed(6),
      (r.costs.outputTokenCost * usdToBdtRate).toFixed(4),
      r.costs.totalTokenCost.toFixed(6),
      (r.costs.totalTokenCost * usdToBdtRate).toFixed(4),
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `save_vocab_tokens_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Render sorting arrow icon
  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 opacity-60 group-hover:opacity-100" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-indigo-600" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      {/* Table Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Search & Active Filters count */}
        <div className="flex flex-1 items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search user, action, model, or ID..."
              value={filters.searchQuery}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, searchQuery: e.target.value }));
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden transition-all"
            />
            {filters.searchQuery && (
              <button
                onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs text-slate-500 font-mono hidden md:inline">
            1 USD = {usdToBdtRate.toFixed(2)} BDT
          </span>
          <button
            onClick={exportToCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Assistive Filter by Month Name Bar */}
      <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 font-bold text-slate-700 shrink-0 mr-1">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <span>Filter by Month:</span>
          </div>

          {/* All Months button */}
          <button
            onClick={() => {
              setFilters((prev) => ({ ...prev, selectedMonth: null }));
              setCurrentPage(1);
            }}
            className={`px-3 py-1 rounded-lg text-xs transition-all flex items-center gap-1.5 ${
              !filters.selectedMonth
                ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 font-medium'
            }`}
          >
            <span>All Months</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                !filters.selectedMonth ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {records.length}
            </span>
          </button>

          {/* Assistive Quick Month Pills */}
          {topMonths.map((m) => {
            const isSelected = filters.selectedMonth === m.key;
            return (
              <button
                key={m.key}
                onClick={() => {
                  setFilters((prev) => ({
                    ...prev,
                    selectedMonth: isSelected ? null : m.key,
                    startDate: null,
                    endDate: null,
                  }));
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs font-semibold ring-2 ring-indigo-200'
                    : 'bg-white text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700 hover:border-indigo-200 border border-slate-200 font-medium'
                }`}
                title={`Filter records by ${m.label} (${m.count} records)`}
              >
                <span>{m.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    isSelected ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {m.count}
                </span>
                {isSelected && <X className="w-3 h-3 ml-0.5 text-white" />}
              </button>
            );
          })}

          {/* Assistive Month Dropdown for any month */}
          <div className="relative inline-flex items-center">
            <select
              value={filters.selectedMonth || ''}
              onChange={(e) => {
                setFilters((prev) => ({
                  ...prev,
                  selectedMonth: e.target.value || null,
                  startDate: null,
                  endDate: null,
                }));
                setCurrentPage(1);
              }}
              className={`text-xs pl-2.5 pr-7 py-1 rounded-lg border font-medium cursor-pointer transition-colors appearance-none ${
                filters.selectedMonth && !topMonths.some((m) => m.key === filters.selectedMonth)
                  ? 'bg-indigo-600 text-white border-indigo-700 font-semibold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <option value="">Choose Month Name...</option>
              {availableMonthsList.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.count} records)
                </option>
              ))}
            </select>
            <ChevronDown
              className={`w-3.5 h-3.5 absolute right-2 pointer-events-none ${
                filters.selectedMonth && !topMonths.some((m) => m.key === filters.selectedMonth)
                  ? 'text-white'
                  : 'text-slate-400'
              }`}
            />
          </div>

          {filters.selectedMonth && (
            <button
              onClick={() => {
                setFilters((prev) => ({ ...prev, selectedMonth: null }));
                setCurrentPage(1);
              }}
              className="text-[11px] text-rose-600 hover:underline font-semibold ml-1 flex items-center gap-0.5"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Month</span>
            </button>
          )}
        </div>

        <div className="text-slate-500 font-mono text-[11px] shrink-0">
          Showing <strong className="text-slate-800">{filteredRecords.length}</strong> of {records.length} records
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {hasActiveFilters && (
        <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Active Filters:</span>
          {filters.selectedMonth && (
            <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-800 border border-indigo-300 px-2 py-0.5 rounded-md text-xs font-semibold shadow-2xs">
              <Calendar className="w-3 h-3 text-indigo-600" />
              Month: {selectedMonthOption ? selectedMonthOption.label : filters.selectedMonth}
              <button
                onClick={() => setFilters((prev) => ({ ...prev, selectedMonth: null }))}
                className="hover:text-indigo-950 ml-0.5 text-indigo-500 font-bold"
                title="Clear Month Filter"
              >
                ×
              </button>
            </span>
          )}
          {filters.selectedUsers.map((u) => (
            <span
              key={u}
              className="inline-flex items-center gap-1 bg-white text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md text-xs font-medium"
            >
              User: {u}
              <button
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    selectedUsers: prev.selectedUsers.filter((x) => x !== u),
                  }))
                }
                className="hover:text-indigo-900 ml-0.5 text-slate-400"
              >
                ×
              </button>
            </span>
          ))}
          {filters.selectedActions.map((a) => (
            <span
              key={a}
              className="inline-flex items-center gap-1 bg-white text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-xs font-medium"
            >
              Action: {ACTION_TYPE_LABELS[a] || a}
              <button
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    selectedActions: prev.selectedActions.filter((x) => x !== a),
                  }))
                }
                className="hover:text-emerald-900 ml-0.5 text-slate-400"
              >
                ×
              </button>
            </span>
          ))}
          {(filters.startDate || filters.endDate) && (
            <span className="inline-flex items-center gap-1 bg-white text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md text-xs font-medium">
              Dates: {filters.startDate || 'Any'} to {filters.endDate || 'Now'}
              <button
                onClick={() => setFilters((prev) => ({ ...prev, startDate: null, endDate: null }))}
                className="hover:text-slate-900 ml-0.5 text-slate-400"
              >
                ×
              </button>
            </span>
          )}
          {(filters.minTokens !== null || filters.maxTokens !== null) && (
            <span className="inline-flex items-center gap-1 bg-white text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md text-xs font-medium">
              Tokens: {filters.minTokens ?? 0} - {filters.maxTokens ?? '∞'}
              <button
                onClick={() => setFilters((prev) => ({ ...prev, minTokens: null, maxTokens: null }))}
                className="hover:text-slate-900 ml-0.5 text-slate-400"
              >
                ×
              </button>
            </span>
          )}
        </div>
      )}

      {/* Main Tabular View */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold select-none">
              {/* 1. User Name with Column Filter Popover */}
              <th className="py-3 px-3 min-w-[150px]">
                <div className="flex items-center justify-between gap-1">
                  <button
                    onClick={() => handleSort('userName')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>User Name</span>
                    {renderSortIcon('userName')}
                  </button>
                  <UserFilterPopover
                    availableUsers={availableUsers}
                    selectedUsers={filters.selectedUsers}
                    onChange={(users) => {
                      setFilters((prev) => ({ ...prev, selectedUsers: users }));
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </th>

              {/* 2. Action Type with Column Filter Popover */}
              <th className="py-3 px-3 min-w-[160px]">
                <div className="flex items-center justify-between gap-1">
                  <button
                    onClick={() => handleSort('actionType')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>Action Type</span>
                    {renderSortIcon('actionType')}
                  </button>
                  <ActionFilterPopover
                    availableActions={availableActions}
                    actionLabels={ACTION_TYPE_LABELS}
                    selectedActions={filters.selectedActions}
                    onChange={(actions) => {
                      setFilters((prev) => ({ ...prev, selectedActions: actions }));
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </th>

              {/* 3. Model Name Column */}
              <th className="py-3 px-3 min-w-[170px]">
                <div className="flex items-center justify-between gap-1">
                  <button
                    onClick={() => handleSort('modelName')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>Model Name</span>
                    {renderSortIcon('modelName')}
                  </button>
                </div>
              </th>

              {/* 4. Timestamp with Date Filter Popover */}
              <th className="py-3 px-3 min-w-[150px]">
                <div className="flex items-center justify-between gap-1">
                  <button
                    onClick={() => handleSort('timestamp')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>Timestamp</span>
                    {renderSortIcon('timestamp')}
                  </button>
                  <DateFilterPopover
                    startDate={filters.startDate}
                    endDate={filters.endDate}
                    selectedMonth={filters.selectedMonth}
                    availableMonths={availableMonthsList}
                    onChange={(start, end) => {
                      setFilters((prev) => ({ ...prev, startDate: start, endDate: end }));
                      setCurrentPage(1);
                    }}
                    onSelectMonth={(m) => {
                      setFilters((prev) => ({
                        ...prev,
                        selectedMonth: m,
                        startDate: null,
                        endDate: null,
                      }));
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </th>

              {/* 5. Input Tokens with Range Popover */}
              <th className="py-3 px-3 text-right min-w-[110px]">
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => handleSort('inputTokens')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>Input Tokens</span>
                    {renderSortIcon('inputTokens')}
                  </button>
                  <NumberRangePopover
                    title="Input Tokens"
                    minValue={filters.minTokens}
                    maxValue={filters.maxTokens}
                    onChange={(min, max) => {
                      setFilters((prev) => ({ ...prev, minTokens: min, maxTokens: max }));
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </th>

              {/* 6. Output Tokens */}
              <th className="py-3 px-3 text-right min-w-[110px]">
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => handleSort('outputTokens')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>Output Tokens</span>
                    {renderSortIcon('outputTokens')}
                  </button>
                </div>
              </th>

              {/* 7. Total Tokens */}
              <th className="py-3 px-3 text-right min-w-[110px]">
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => handleSort('totalTokens')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>Total Tokens</span>
                    {renderSortIcon('totalTokens')}
                  </button>
                </div>
              </th>

              {/* 8. inpuTokenCost (USD & BDT) */}
              <th className="py-3 px-3 text-right min-w-[130px] bg-slate-100/50">
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => handleSort('inputTokenCost')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>inpuTokenCost</span>
                    {renderSortIcon('inputTokenCost')}
                  </button>
                </div>
              </th>

              {/* 9. OutputTokenCost (USD & BDT) */}
              <th className="py-3 px-3 text-right min-w-[130px] bg-slate-100/50">
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => handleSort('outputTokenCost')}
                    className="flex items-center gap-1 hover:text-slate-900 group"
                  >
                    <span>OutputTokenCost</span>
                    {renderSortIcon('outputTokenCost')}
                  </button>
                </div>
              </th>

              {/* 10. TotalTokenCost (USD & BDT) */}
              <th className="py-3 px-3 text-right min-w-[145px] bg-indigo-50/60 text-indigo-950 font-bold">
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => handleSort('totalTokenCost')}
                    className="flex items-center gap-1 hover:text-indigo-900 group"
                  >
                    <span>TotalTokenCost</span>
                    {renderSortIcon('totalTokenCost')}
                  </button>
                  <NumberRangePopover
                    title="Total Cost"
                    isCurrency={true}
                    step={0.0001}
                    minValue={filters.minCost}
                    maxValue={filters.maxCost}
                    onChange={(min, max) => {
                      setFilters((prev) => ({ ...prev, minCost: min, maxCost: max }));
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 font-normal">
            {paginatedRecords.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-400">
                  <div className="max-w-sm mx-auto flex flex-col items-center">
                    <SlidersHorizontal className="w-8 h-8 text-slate-300 mb-2" />
                    {records.length === 0 ? (
                      <>
                        <p className="text-sm font-medium text-slate-700">No token usage records in database</p>
                        <p className="text-xs text-slate-500 mt-1">
                          No tokenUsage documents found. When your Android app logs token usage, they will appear here live.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-slate-700">No token logs matched your filters</p>
                        <p className="text-xs text-slate-500 mt-1">Try clearing user or date filters to view usage records.</p>
                        <button
                          onClick={resetFilters}
                          className="mt-3 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md transition-colors"
                        >
                          Clear All Filters
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRecords.map((item) => {
                const hasUserName = !!(item.userName && item.userName.trim());
                const hasAction = !!(item.actionType && item.actionType.trim());
                const hasTimestamp = !!(item.timestamp && !isNaN(item.timestamp.getTime()));
                const hasInputTokens = typeof item.inputTokens === 'number' && !isNaN(item.inputTokens);
                const hasOutputTokens = typeof item.outputTokens === 'number' && !isNaN(item.outputTokens);
                const hasTotalTokens = typeof item.totalTokens === 'number' && !isNaN(item.totalTokens);

                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    onClick={() => {
                      if (hasUserName) {
                        onSelectUserForDetail?.(item.userName!, item.userId || '');
                      }
                    }}
                  >
                    {/* User Name */}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {hasUserName ? (
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-[11px] shrink-0 border border-slate-200">
                            {item.userName!.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 hover:text-indigo-600">
                              {item.userName}
                            </span>
                            {item.userEmail && (
                              <span className="block text-[10px] text-slate-400 font-normal truncate max-w-[130px]">
                                {item.userEmail}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">not found</span>
                      )}
                    </td>

                    {/* Action Type */}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {hasAction ? (
                        <span className="font-medium text-slate-700">
                          {ACTION_TYPE_LABELS[item.actionType!] || item.actionType}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">not found</span>
                      )}
                    </td>

                    {/* Model Name: Show exact value from Firestore! Only if missing, show not found, using default */}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {item.hasModelNameInDb ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-100 text-slate-800 border border-slate-200">
                          {item.modelDisplay}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 italic">
                          not found, using default
                        </span>
                      )}
                    </td>

                    {/* Timestamp */}
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-500 font-mono tabular-nums">
                      {hasTimestamp ? (
                        <div className="flex flex-col">
                          <span>{item.timestamp!.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                          <span className="text-[10px] text-slate-400">
                            {item.timestamp!.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">not found</span>
                      )}
                    </td>

                    {/* Input Tokens */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {hasInputTokens ? (
                        formatTokensOrNotFound(item.inputTokens)
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">not found</span>
                      )}
                    </td>

                    {/* Output Tokens */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {hasOutputTokens ? (
                        formatTokensOrNotFound(item.outputTokens)
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">not found</span>
                      )}
                    </td>

                    {/* Total Tokens */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {hasTotalTokens ? (
                        formatTokensOrNotFound(item.totalTokens)
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">not found</span>
                      )}
                    </td>

                    {/* inpuTokenCost (USD & BDT) */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap bg-slate-50/40">
                      <span className="text-slate-700 font-medium block">
                        {formatCurrency(item.costs.inputTokenCost)}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-normal">
                        {formatBDT(item.costs.inputTokenCost, usdToBdtRate)}
                      </span>
                    </td>

                    {/* OutputTokenCost (USD & BDT) */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap bg-slate-50/40">
                      <span className="text-slate-700 font-medium block">
                        {formatCurrency(item.costs.outputTokenCost)}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-normal">
                        {formatBDT(item.costs.outputTokenCost, usdToBdtRate)}
                      </span>
                    </td>

                    {/* TotalTokenCost (USD & BDT) */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap bg-indigo-50/30">
                      <span className="font-bold text-emerald-700 block">
                        {formatCurrency(item.costs.totalTokenCost)}
                      </span>
                      <span className="text-[10px] text-emerald-800/80 font-semibold block">
                        {formatBDT(item.costs.totalTokenCost, usdToBdtRate)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Table Footer: Column Summary Totals for Filtered View */}
          {sortedRecords.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900 text-xs">
                <td className="py-3 px-3" colSpan={4}>
                  <div className="flex items-center gap-2">
                    <span>
                      Summary Totals ({filteredRecords.length} filtered rows
                      {selectedMonthOption ? ` · ${selectedMonthOption.label}` : ''})
                    </span>
                  </div>
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatTokensOrNotFound(filteredTotals.inputTokens)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatTokensOrNotFound(filteredTotals.outputTokens)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-950">
                  {formatTokensOrNotFound(filteredTotals.totalTokens)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums bg-slate-200/50">
                  <div>{formatCurrency(filteredTotals.inputTokenCost)}</div>
                  <div className="text-[10px] text-slate-500 font-normal">{formatBDT(filteredTotals.inputTokenCost, usdToBdtRate)}</div>
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums bg-slate-200/50">
                  <div>{formatCurrency(filteredTotals.outputTokenCost)}</div>
                  <div className="text-[10px] text-slate-500 font-normal">{formatBDT(filteredTotals.outputTokenCost, usdToBdtRate)}</div>
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-800 bg-indigo-100/60 font-extrabold">
                  <div>{formatCurrency(filteredTotals.totalTokenCost)}</div>
                  <div className="text-[10px] text-emerald-900 font-bold">{formatBDT(filteredTotals.totalTokenCost, usdToBdtRate)}</div>
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="p-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs cursor-pointer focus:ring-1 focus:ring-indigo-500"
          >
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span className="text-slate-400">|</span>
          <span className="font-mono tabular-nums">
            Showing {sortedRecords.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, sortedRecords.length)} of {sortedRecords.length} records
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 font-medium">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
