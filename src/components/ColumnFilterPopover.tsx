import React, { useState, useRef, useEffect } from 'react';
import { Filter, X, Check, Search, Calendar } from 'lucide-react';

interface UserFilterPopoverProps {
  availableUsers: string[];
  selectedUsers: string[];
  onChange: (users: string[]) => void;
}

export const UserFilterPopover: React.FC<UserFilterPopoverProps> = ({
  availableUsers,
  selectedUsers,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const filteredUsers = availableUsers.filter((u) =>
    u.toLowerCase().includes(search.toLowerCase())
  );

  const toggleUser = (userName: string) => {
    if (selectedUsers.includes(userName)) {
      onChange(selectedUsers.filter((u) => u !== userName));
    } else {
      onChange([...selectedUsers, userName]);
    }
  };

  const selectAll = () => {
    onChange([...availableUsers]);
  };

  const clearAll = () => {
    onChange([]);
  };

  const isActive = selectedUsers.length > 0;

  return (
    <div className="relative inline-block text-left" ref={popoverRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className={`p-1 rounded transition-colors ${
          isActive
            ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
            : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
        }`}
        title={`Filter by User ${isActive ? `(${selectedUsers.length} selected)` : ''}`}
      >
        <Filter className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 mt-2 w-64 rounded-xl bg-white shadow-xl ring-1 ring-black/5 border border-slate-200 z-50 p-3 text-xs"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-800">Filter by User Name</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-between my-2 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={selectAll}
              className="text-indigo-600 hover:underline font-medium"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="text-slate-500 hover:underline"
            >
              Clear
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
            {filteredUsers.length === 0 ? (
              <div className="py-2 text-center text-slate-400 italic">No users found</div>
            ) : (
              filteredUsers.map((user) => {
                const checked = selectedUsers.includes(user);
                return (
                  <label
                    key={user}
                    className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleUser(user)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                    />
                    <span className="truncate text-slate-700">{user}</span>
                  </label>
                );
              })
            )}
          </div>

          {isActive && (
            <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center text-[11px] text-slate-500">
              <span>{selectedUsers.length} of {availableUsers.length} active</span>
              <button
                type="button"
                onClick={clearAll}
                className="text-red-600 hover:underline font-medium"
              >
                Reset
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface ActionFilterPopoverProps {
  availableActions: string[];
  actionLabels: Record<string, string>;
  selectedActions: string[];
  onChange: (actions: string[]) => void;
}

export const ActionFilterPopover: React.FC<ActionFilterPopoverProps> = ({
  availableActions,
  actionLabels,
  selectedActions,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const toggleAction = (act: string) => {
    if (selectedActions.includes(act)) {
      onChange(selectedActions.filter((a) => a !== act));
    } else {
      onChange([...selectedActions, act]);
    }
  };

  const isActive = selectedActions.length > 0;

  return (
    <div className="relative inline-block text-left" ref={popoverRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className={`p-1 rounded transition-colors ${
          isActive
            ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
            : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
        }`}
        title={`Filter by Action Type ${isActive ? `(${selectedActions.length} active)` : ''}`}
      >
        <Filter className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 mt-2 w-64 rounded-xl bg-white shadow-xl ring-1 ring-black/5 border border-slate-200 z-50 p-3 text-xs"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-800">Filter Action Types</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between my-2 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => onChange([...availableActions])}
              className="text-indigo-600 hover:underline font-medium"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-slate-500 hover:underline"
            >
              Clear
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
            {availableActions.map((act) => {
              const checked = selectedActions.includes(act);
              return (
                <label
                  key={act}
                  className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAction(act)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                  />
                  <span className="truncate text-slate-700">
                    {actionLabels[act] || act}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface DateFilterPopoverProps {
  startDate: string | null;
  endDate: string | null;
  selectedMonth?: string | null;
  availableMonths?: { key: string; label: string; count: number }[];
  onChange: (start: string | null, end: string | null) => void;
  onSelectMonth?: (monthKey: string | null) => void;
}

export const DateFilterPopover: React.FC<DateFilterPopoverProps> = ({
  startDate,
  endDate,
  selectedMonth,
  availableMonths,
  onChange,
  onSelectMonth,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const isActive = startDate !== null || endDate !== null || !!selectedMonth;

  const setPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    onSelectMonth?.(null);
    onChange(start.toISOString().split('T')[0], end.toISOString().split('T')[0]);
    setIsOpen(false);
  };

  const handleThisMonthPreset = () => {
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    onChange(null, null);
    onSelectMonth?.(currentMonthKey);
    setIsOpen(false);
  };

  const handleLastMonthPreset = () => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    onChange(null, null);
    onSelectMonth?.(prevMonthKey);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left" ref={popoverRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className={`p-1 rounded transition-colors ${
          isActive
            ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
            : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
        }`}
        title={`Filter by Date & Month ${isActive ? '(Active)' : ''}`}
      >
        <Filter className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 mt-2 w-72 rounded-xl bg-white shadow-xl ring-1 ring-black/5 border border-slate-200 z-50 p-3 text-xs"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Filter by Timestamp & Month
            </span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Assistive Filter by Month Name */}
          <div className="my-2.5 p-2 bg-indigo-50/50 rounded-lg border border-indigo-100/80">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-bold text-indigo-900 block">
                Filter by Month Name:
              </label>
              {selectedMonth && (
                <button
                  type="button"
                  onClick={() => onSelectMonth?.(null)}
                  className="text-[10px] text-rose-600 hover:underline font-semibold"
                >
                  Clear Month
                </button>
              )}
            </div>
            <select
              value={selectedMonth || ''}
              onChange={(e) => {
                const val = e.target.value || null;
                onSelectMonth?.(val);
                onChange(null, null);
                setIsOpen(false);
              }}
              className="w-full px-2 py-1.5 bg-white border border-indigo-200 rounded text-xs font-semibold text-indigo-950 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden cursor-pointer"
            >
              <option value="">All Months (No Month Filter)</option>
              {availableMonths?.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.count} records)
                </option>
              ))}
            </select>
          </div>

          {/* Quick Presets */}
          <div className="grid grid-cols-2 gap-1 mb-2">
            <button
              type="button"
              onClick={handleThisMonthPreset}
              className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-center text-slate-700 font-medium"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={handleLastMonthPreset}
              className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-center text-slate-700 font-medium"
            >
              Last Month
            </button>
            <button
              type="button"
              onClick={() => setPreset(7)}
              className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-center text-slate-700"
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => setPreset(30)}
              className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-center text-slate-700"
            >
              Last 30 Days
            </button>
          </div>

          {/* Custom Date Range */}
          <div className="space-y-2 mt-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-600 block">Custom Date Range:</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">From Date</label>
                <input
                  type="date"
                  value={startDate || ''}
                  onChange={(e) => {
                    onSelectMonth?.(null);
                    onChange(e.target.value || null, endDate);
                  }}
                  className="w-full px-1.5 py-1 bg-slate-50 border border-slate-200 rounded text-[11px]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">To Date</label>
                <input
                  type="date"
                  value={endDate || ''}
                  onChange={(e) => {
                    onSelectMonth?.(null);
                    onChange(startDate, e.target.value || null);
                  }}
                  className="w-full px-1.5 py-1 bg-slate-50 border border-slate-200 rounded text-[11px]"
                />
              </div>
            </div>
          </div>

          {isActive && (
            <button
              type="button"
              onClick={() => {
                onChange(null, null);
                onSelectMonth?.(null);
                setIsOpen(false);
              }}
              className="w-full mt-3 py-1 text-center text-red-600 hover:underline text-[11px] font-medium"
            >
              Clear All Date & Month Filters
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface NumberRangePopoverProps {
  title: string;
  minValue: number | null;
  maxValue: number | null;
  step?: number;
  isCurrency?: boolean;
  onChange: (min: number | null, max: number | null) => void;
}

export const NumberRangePopover: React.FC<NumberRangePopoverProps> = ({
  title,
  minValue,
  maxValue,
  step = 1,
  isCurrency = false,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const isActive = minValue !== null || maxValue !== null;

  return (
    <div className="relative inline-block text-left" ref={popoverRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className={`p-1 rounded transition-colors ${
          isActive
            ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
            : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
        }`}
        title={`Filter ${title} Range ${isActive ? '(Active)' : ''}`}
      >
        <Filter className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 mt-2 w-56 rounded-xl bg-white shadow-xl ring-1 ring-black/5 border border-slate-200 z-50 p-3 text-xs"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-800">Filter {title}</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2 my-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1 font-medium">Minimum {isCurrency ? '($)' : ''}</label>
              <input
                type="number"
                step={step}
                placeholder="0"
                value={minValue ?? ''}
                onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value), maxValue)}
                className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1 font-medium">Maximum {isCurrency ? '($)' : ''}</label>
              <input
                type="number"
                step={step}
                placeholder="No limit"
                value={maxValue ?? ''}
                onChange={(e) => onChange(minValue, e.target.value === '' ? null : Number(e.target.value))}
                className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          {isActive && (
            <button
              type="button"
              onClick={() => onChange(null, null)}
              className="w-full mt-2 pt-2 border-t border-slate-100 text-center text-red-600 hover:underline text-[11px] font-medium"
            >
              Reset Range
            </button>
          )}
        </div>
      )}
    </div>
  );
};
