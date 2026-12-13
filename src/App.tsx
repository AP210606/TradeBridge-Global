import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PublicFooter, PublicHeader, type PublicPage } from './components/PublicHeaderFooter';
import { PublicPages } from './components/PublicPages';
import { AuthViews } from './components/AuthViews';
import { TradeToolsSuite } from './components/TradeToolsSuite';
import { WorkspaceShell, type WorkspaceTab } from './components/WorkspaceShell';

function AppRouter() {
  const { user, toasts, dismissToast } = useAuth();
  const [mode, setMode] = useState<'public' | 'workspace'>('public');
  const [publicPage, setPublicPage] = useState<PublicPage>('home');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('overview');
  const [inviteToken, setInviteToken] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    if (inv) {
      setInviteToken(inv);
      setPublicPage('register');
    }
  }, []);

  const navigatePublic = (page: PublicPage) => {
    setMode('public');
    setPublicPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openWorkspace = (tab?: string) => {
    if (!user) {
      navigatePublic('login');
      return;
    }
    setWorkspaceTab((tab as WorkspaceTab) || 'overview');
    setMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#081221] text-slate-900 dark:text-slate-100">
      {mode === 'workspace' && user ? (
        <WorkspaceShell
          initialTab={workspaceTab}
          onExitToPublic={() => navigatePublic('home')}
        />
      ) : (
        <>
          <PublicHeader
            activePage={publicPage}
            onNavigate={navigatePublic}
            onEnterWorkspace={() => openWorkspace('overview')}
          />
          <main className="flex-1">
            {publicPage === 'tools' ? (
              <TradeToolsSuite />
            ) : publicPage === 'login' || publicPage === 'register' ? (
              <AuthViews
                initialMode={publicPage}
                inviteToken={inviteToken}
                onSuccess={() => openWorkspace('overview')}
                onSwitchPage={(m) => setPublicPage(m)}
              />
            ) : (
              <PublicPages
                page={publicPage}
                onNavigate={navigatePublic}
                onOpenWorkspace={openWorkspace}
              />
            )}
          </main>
          <PublicFooter onNavigate={navigatePublic} />
        </>
      )}

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-xl shadow-lg border text-xs font-medium flex items-center justify-between gap-3 ${
              toast.type === 'error'
                ? 'bg-rose-950 text-rose-100 border-rose-800'
                : toast.type === 'success'
                ? 'bg-teal-950 text-teal-100 border-teal-800'
                : 'bg-[#0F172A] text-white border-slate-700'
            }`}
          >
            <span>{toast.message}</span>
            <button onClick={() => dismissToast(toast.id)} className="opacity-70 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
