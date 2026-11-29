import React from 'react';
import { RefreshCw, Sliders, LayoutDashboard, Table, BarChart2, Wrench, LogOut, BookOpen } from 'lucide-react';

interface HeaderProps {
  activeTab: 'overview' | 'logs' | 'analytics' | 'models' | 'globalCache' | 'temp';
  setActiveTab: (tab: 'overview' | 'logs' | 'analytics' | 'models' | 'globalCache' | 'temp') => void;
  onRefreshData: () => void;
  isRefreshing: boolean;
  userLabel?: string | null;
  onSignOut?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onRefreshData,
  isRefreshing,
  userLabel,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-base shadow-sm">
              SV
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-lg tracking-tight whitespace-nowrap">
                  Save vocab
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded text-indigo-700 bg-indigo-50 border border-indigo-100 uppercase tracking-wider">
                  Admin Panel
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">
                Token Usage & Cost Analytics
              </p>
            </div>
          </div>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'overview'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-slate-500" />
              <span>Dashboard</span>
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'logs'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Table className="w-4 h-4 text-slate-500" />
              <span>Token Logs</span>
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'analytics'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <BarChart2 className="w-4 h-4 text-slate-500" />
              <span>Cost Analytics</span>
            </button>
            <button
              onClick={() => setActiveTab('models')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'models'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Sliders className="w-4 h-4 text-slate-500" />
              <span>Model Pricing</span>
            </button>
            <button
              onClick={() => setActiveTab('globalCache')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'globalCache'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="w-4 h-4 text-slate-500" />
              <span>Global Cache</span>
            </button>
            <button
              onClick={() => setActiveTab('temp')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'temp'
                  ? 'bg-amber-50 text-amber-900 font-semibold border border-amber-200'
                  : 'text-amber-700 hover:text-amber-900 hover:bg-amber-50/70'
              }`}
            >
              <Wrench className="w-4 h-4 text-amber-600" />
              <span>Temp Page</span>
            </button>
          </nav>

          {/* Zone 3: Refresh & Account Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onRefreshData}
              disabled={isRefreshing}
              title="Refresh token logs"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
              <span className="hidden sm:inline">Refresh Data</span>
            </button>

            {onSignOut && (
              <button
                onClick={onSignOut}
                title={userLabel ? `Signed in as ${userLabel} — Click to sign out` : 'Sign out'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                {userLabel && (
                  <span className="hidden xl:inline max-w-[140px] truncate font-normal text-slate-500">
                    {userLabel}
                  </span>
                )}
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Bar */}
        <div className="flex md:hidden overflow-x-auto py-2 border-t border-slate-100 gap-1 text-xs">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-1 rounded whitespace-nowrap ${
              activeTab === 'overview' ? 'bg-slate-900 text-white font-medium' : 'text-slate-600'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-3 py-1 rounded whitespace-nowrap ${
              activeTab === 'logs' ? 'bg-slate-900 text-white font-medium' : 'text-slate-600'
            }`}
          >
            Token Logs
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3 py-1 rounded whitespace-nowrap ${
              activeTab === 'analytics' ? 'bg-slate-900 text-white font-medium' : 'text-slate-600'
            }`}
          >
            Analytics
          </button>
          <button
            onClick={() => setActiveTab('models')}
            className={`px-3 py-1 rounded whitespace-nowrap ${
              activeTab === 'models' ? 'bg-slate-900 text-white font-medium' : 'text-slate-600'
            }`}
          >
            Model Pricing
          </button>
          <button
            onClick={() => setActiveTab('globalCache')}
            className={`px-3 py-1 rounded whitespace-nowrap ${
              activeTab === 'globalCache' ? 'bg-slate-900 text-white font-medium' : 'text-slate-600'
            }`}
          >
            Global Cache
          </button>
          <button
            onClick={() => setActiveTab('temp')}
            className={`px-3 py-1 rounded whitespace-nowrap ${
              activeTab === 'temp' ? 'bg-amber-600 text-white font-medium' : 'text-amber-700'
            }`}
          >
            Temp Page
          </button>
        </div>
      </div>
    </header>
  );
};
