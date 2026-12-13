import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  FileSpreadsheet,
  MessageSquare,
  ClipboardList,
  FileText,
  Ship,
  FileCheck,
  Wallet,
  Building2,
  Sparkles,
  ShieldAlert,
  Calculator,
  LogOut,
  Bell,
  Moon,
  Sun,
  ArrowLeft,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ProductsManager, RFQsWorkspace, MessagingInbox } from './workspace/MarketplaceOpsTab';
import { OrdersManager, DocumentsStudio, LogisticsAndTrackingWorkspace, CustomsWorkspace } from './workspace/TradeLogisticsOpsTab';
import { FinanceWorkspace, CompanyAndTeamWorkspace, AiTradeAssistant, SuperAdminConsole } from './workspace/FinanceAiAdminTab';
import { TradeToolsSuite } from './TradeToolsSuite';

export type WorkspaceTab =
  | 'overview'
  | 'products'
  | 'rfqs'
  | 'messages'
  | 'orders'
  | 'documents'
  | 'logistics'
  | 'customs'
  | 'finance'
  | 'company'
  | 'subscription'
  | 'tools'
  | 'ai'
  | 'admin';

export const WorkspaceShell: React.FC<{
  initialTab?: WorkspaceTab;
  onExitToPublic: () => void;
}> = ({ initialTab = 'overview', onExitToPublic }) => {
  const { user, company, notifications, markNotificationRead, logout, theme, toggleTheme, apiFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [showNotifs, setShowNotifs] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [overviewStats, setOverviewStats] = useState({ orders: 0, rfqs: 0, shipments: 0, docs: 0 });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ orders: any[] }>('/api/operations/orders').catch(() => ({ orders: [] })),
      apiFetch<{ rfqs: any[] }>('/api/marketplace/rfqs').catch(() => ({ rfqs: [] })),
      apiFetch<{ shipments: any[] }>('/api/operations/shipments').catch(() => ({ shipments: [] })),
      apiFetch<{ documents: any[] }>('/api/operations/documents').catch(() => ({ documents: [] })),
    ]).then(([o, r, s, d]) => {
      setOverviewStats({
        orders: o.orders?.length || 0,
        rfqs: r.rfqs?.length || 0,
        shipments: s.shipments?.length || 0,
        docs: d.documents?.length || 0,
      });
    });
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode; adminOnly?: boolean }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Products Catalog', icon: <Package className="w-4 h-4" /> },
    { id: 'rfqs', label: 'RFQs & Quotations', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'orders', label: 'Trade Orders', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'documents', label: 'Trade Documents', icon: <FileText className="w-4 h-4" /> },
    { id: 'logistics', label: 'Logistics & Tracking', icon: <Ship className="w-4 h-4" /> },
    { id: 'customs', label: 'Customs Clearance', icon: <FileCheck className="w-4 h-4" /> },
    { id: 'finance', label: 'Payments & P&L', icon: <Wallet className="w-4 h-4" /> },
    { id: 'company', label: 'Company & Team', icon: <Building2 className="w-4 h-4" /> },
    { id: 'tools', label: 'Trade Tools', icon: <Calculator className="w-4 h-4" /> },
    { id: 'ai', label: 'AI Trade Assistant', icon: <Sparkles className="w-4 h-4" /> },
    ...(user?.role === 'super_admin'
      ? [{ id: 'admin' as WorkspaceTab, label: 'Super Admin', icon: <ShieldAlert className="w-4 h-4" /> }]
      : []),
  ];

  const activeLabel = navItems.find((n) => n.id === activeTab)?.label || 'Workspace';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#081221] text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0F172A] text-slate-200 flex flex-col border-r border-slate-800 transition-transform lg:static lg:translate-x-0 ${
          mobileMenu ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <span className="font-bold text-white font-display tracking-tight">TradeBridge Global</span>
          <button onClick={() => setMobileMenu(false)} className="lg:hidden text-slate-400 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-slate-800 text-xs">
          <div className="font-semibold text-white truncate">{company?.name || user?.fullName}</div>
          <div className="text-slate-400 capitalize mt-0.5">{user?.role.replace('_', ' ')}</div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenu(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === item.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1">
          <button
            type="button"
            onClick={onExitToPublic}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Public Marketplace
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              onExitToPublic();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-300 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-6 bg-white dark:bg-[#0F1E33] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenu(true)} className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span>Workspace</span>
              <span>/</span>
              <span className="font-semibold text-slate-900 dark:text-white">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 relative">
            <button onClick={toggleTheme} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer" title="Toggle theme">
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowNotifs((v) => !v)}
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-teal-600 text-white text-[10px] font-mono rounded-full flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>

            {showNotifs && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-3 z-50 max-h-80 overflow-y-auto space-y-2">
                <div className="text-xs font-bold border-b border-slate-200 dark:border-slate-800 pb-2">Notifications</div>
                {notifications.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">No notifications yet.</div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.linkView) setActiveTab(n.linkView as WorkspaceTab);
                        setShowNotifs(false);
                      }}
                      className={`w-full text-left p-2 rounded-lg text-xs cursor-pointer ${
                        n.read ? 'opacity-65' : 'bg-teal-50/60 dark:bg-teal-950/30'
                      }`}
                    >
                      <div className="font-semibold">{n.title}</div>
                      <div className="text-slate-500 mt-0.5">{n.body}</div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Welcome back, {user?.fullName}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {company
                    ? `${company.name} · Verification: ${company.verificationStatus}`
                    : 'Administrator workspace'}
                </p>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatBox label="Active Trade Orders" value={overviewStats.orders} onClick={() => setActiveTab('orders')} />
                <StatBox label="Marketplace RFQs" value={overviewStats.rfqs} onClick={() => setActiveTab('rfqs')} />
                <StatBox label="Tracked Shipments" value={overviewStats.shipments} onClick={() => setActiveTab('logistics')} />
                <StatBox label="Trade Documents" value={overviewStats.docs} onClick={() => setActiveTab('documents')} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <QuickAction title="Manage Products" desc="Publish catalog listings with HS codes and MOQ" onClick={() => setActiveTab('products')} />
                <QuickAction title="RFQs & Quotations" desc="Compare offers or submit supplier quotes" onClick={() => setActiveTab('rfqs')} />
                <QuickAction title="AI Trade Assistant" desc="Analyze documents, draft messages, or summarize orders" onClick={() => setActiveTab('ai')} />
              </div>
            </div>
          )}

          {activeTab === 'products' && <ProductsManager />}
          {activeTab === 'rfqs' && <RFQsWorkspace onOrderCreated={() => setActiveTab('orders')} />}
          {activeTab === 'messages' && <MessagingInbox />}
          {activeTab === 'orders' && <OrdersManager />}
          {activeTab === 'documents' && <DocumentsStudio />}
          {activeTab === 'logistics' && <LogisticsAndTrackingWorkspace />}
          {activeTab === 'customs' && <CustomsWorkspace />}
          {activeTab === 'finance' && <FinanceWorkspace />}
          {(activeTab === 'company' || activeTab === 'subscription') && <CompanyAndTeamWorkspace />}
          {activeTab === 'tools' && <TradeToolsSuite />}
          {activeTab === 'ai' && <AiTradeAssistant />}
          {activeTab === 'admin' && user?.role === 'super_admin' && <SuperAdminConsole />}
        </main>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: number; onClick: () => void }> = ({ label, value, onClick }) => (
  <button onClick={onClick} className="text-left bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-teal-500 transition-colors cursor-pointer">
    <div className="text-xs text-slate-500">{label}</div>
    <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">{value}</div>
  </button>
);

const QuickAction: React.FC<{ title: string; desc: string; onClick: () => void }> = ({ title, desc, onClick }) => (
  <button onClick={onClick} className="text-left bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-teal-500 transition-colors cursor-pointer">
    <div className="font-semibold text-sm text-slate-900 dark:text-white">{title}</div>
    <p className="text-xs text-slate-500 mt-1">{desc}</p>
  </button>
);
