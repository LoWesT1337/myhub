import { useState, type ReactNode } from 'react';
import { Activity, Home, KeyRound, Layers, LogOut } from 'lucide-react';
import { ACTIVE_NAV_APPS, type HubTabId } from '../registry/apps';
import type { HealthResponse } from '../api/client';
import { ChangePasswordModal } from './ChangePasswordModal';

interface LayoutProps {
  activeTab: HubTabId;
  onSelectTab: (tab: HubTabId) => void;
  health: HealthResponse | null;
  envManagedAuth: boolean;
  onLogout: () => void;
  children: ReactNode;
}

export function Layout({
  activeTab,
  onSelectTab,
  health,
  envManagedAuth,
  onLogout,
  children,
}: LayoutProps) {
  const isHealthy = health?.status === 'ok';
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b101b]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1560px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16">
          {/* Brand + Navigation Tabs */}
          <div className="flex items-center gap-6 overflow-x-auto">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 group-hover:scale-105 transition-transform">
                <Layers className="h-5 w-5 text-white" />
              </div>
              <div className="text-left">
                <div className="text-sm font-bold tracking-tight text-white">My Hub</div>
                <div className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
                  Personal Workspace
                </div>
              </div>
            </button>

            <nav className="flex items-center gap-1.5" aria-label="Primary Navigation">
              {/* First tab in navigation: Association Solitaire */}
              {ACTIVE_NAV_APPS.map((app) => {
                const Icon = app.icon;
                const isActive = activeTab === app.tabId;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onSelectTab(app.tabId)}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all shrink-0 ${
                      isActive
                        ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40 shadow-sm'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    />
                    <span>{app.name}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onSelectTab('home')}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all shrink-0 ${
                  activeTab === 'home'
                    ? 'bg-white/10 text-white ring-1 ring-white/20 shadow-sm'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Home className="h-4 w-4" />
                <span>Home</span>
              </button>
            </nav>
          </div>

          {/* Live System Status + Auth Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs">
              <Activity
                className={`h-3.5 w-3.5 ${
                  isHealthy ? 'text-emerald-400' : 'text-amber-400 animate-pulse'
                }`}
              />
              <span className="text-slate-300 font-medium">
                {isHealthy ? 'Docker API & DB Online' : 'Connecting...'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              title="Security & Password"
              className="rounded-lg border border-white/10 bg-slate-900/80 p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <KeyRound className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1560px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {children}
      </main>

      {showPasswordModal && (
        <ChangePasswordModal
          envManaged={envManagedAuth}
          onClose={() => setShowPasswordModal(false)}
        />
      )}
    </div>
  );
}
