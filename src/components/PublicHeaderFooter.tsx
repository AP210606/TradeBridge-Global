import React from 'react';
import { Moon, Sun, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_LABELS, type SupportedLang } from '../i18n/translations';

export type PublicPage =
  | 'home'
  | 'marketplace'
  | 'products'
  | 'buyers'
  | 'suppliers'
  | 'manufacturers'
  | 'rfqs'
  | 'logistics'
  | 'customs'
  | 'directory'
  | 'tools'
  | 'country-guide'
  | 'how-it-works'
  | 'pricing'
  | 'about'
  | 'contact'
  | 'help'
  | 'login'
  | 'register'
  | 'privacy'
  | 'terms';

interface Props {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onEnterWorkspace: () => void;
}

export const PublicHeader: React.FC<Props> = ({ activePage, onNavigate, onEnterWorkspace }) => {
  const { user, t } = useAuth();

  const navLinks: Array<{ id: PublicPage; label: string }> = [
    { id: 'marketplace', label: t('marketplace') },
    { id: 'rfqs', label: t('rfqs') },
    { id: 'logistics', label: t('logistics') },
    { id: 'tools', label: t('tools') },
    { id: 'pricing', label: t('pricing') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#081221]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap shrink-0 cursor-pointer font-display"
        >
          TradeBridge Global
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          {navLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onNavigate(link.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activePage === link.id
                  ? 'text-teal-700 dark:text-teal-400 border-b-2 border-teal-600 dark:border-teal-400'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onEnterWorkspace}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('workspace')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('signIn')}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export const PublicFooter: React.FC<{ onNavigate: (page: PublicPage) => void }> = ({ onNavigate }) => {
  const { theme, toggleTheme, lang, setLang } = useAuth();

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1628] text-slate-600 dark:text-slate-400 mt-16">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-10 border-b border-slate-200 dark:border-slate-800">
          <div className="lg:col-span-2 space-y-4">
            <div className="text-lg font-bold text-[#0F172A] dark:text-white font-display">
              TradeBridge Global
            </div>
            <p className="text-sm leading-relaxed max-w-sm">
              Global B2B import-export infrastructure connecting buyers, verified manufacturers, logistics carriers, customs brokers, and inspection agencies.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900">
                <Globe className="w-3.5 h-3.5 text-teal-600" />
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as SupportedLang)}
                  aria-label="Language"
                  className="bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([k, label]) => (
                    <option key={k} value={k} className="dark:bg-slate-900">
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-slate-900 dark:text-white">Marketplace</div>
            <ul className="space-y-2">
              <li><button onClick={() => onNavigate('marketplace')} className="hover:text-teal-600 cursor-pointer">Global Marketplace</button></li>
              <li><button onClick={() => onNavigate('products')} className="hover:text-teal-600 cursor-pointer">Find Products</button></li>
              <li><button onClick={() => onNavigate('buyers')} className="hover:text-teal-600 cursor-pointer">Find Buyers</button></li>
              <li><button onClick={() => onNavigate('suppliers')} className="hover:text-teal-600 cursor-pointer">Find Suppliers</button></li>
              <li><button onClick={() => onNavigate('manufacturers')} className="hover:text-teal-600 cursor-pointer">Find Manufacturers</button></li>
              <li><button onClick={() => onNavigate('rfqs')} className="hover:text-teal-600 cursor-pointer">Buying Requirements</button></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-slate-900 dark:text-white">Trade & Logistics</div>
            <ul className="space-y-2">
              <li><button onClick={() => onNavigate('logistics')} className="hover:text-teal-600 cursor-pointer">Logistics Services</button></li>
              <li><button onClick={() => onNavigate('customs')} className="hover:text-teal-600 cursor-pointer">Customs Brokers</button></li>
              <li><button onClick={() => onNavigate('directory')} className="hover:text-teal-600 cursor-pointer">Business Directory</button></li>
              <li><button onClick={() => onNavigate('tools')} className="hover:text-teal-600 cursor-pointer">Free Trade Tools</button></li>
              <li><button onClick={() => onNavigate('country-guide')} className="hover:text-teal-600 cursor-pointer">Country-wise Trade Guide</button></li>
              <li><a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-teal-600">API Documentation</a></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-slate-900 dark:text-white">Platform</div>
            <ul className="space-y-2">
              <li><button onClick={() => onNavigate('how-it-works')} className="hover:text-teal-600 cursor-pointer">How It Works</button></li>
              <li><button onClick={() => onNavigate('pricing')} className="hover:text-teal-600 cursor-pointer">Pricing</button></li>
              <li><button onClick={() => onNavigate('about')} className="hover:text-teal-600 cursor-pointer">About Us</button></li>
              <li><button onClick={() => onNavigate('contact')} className="hover:text-teal-600 cursor-pointer">Contact Us</button></li>
              <li><button onClick={() => onNavigate('help')} className="hover:text-teal-600 cursor-pointer">Help Center</button></li>
              <li><button onClick={() => onNavigate('privacy')} className="hover:text-teal-600 cursor-pointer">Privacy Policy</button></li>
              <li><button onClick={() => onNavigate('terms')} className="hover:text-teal-600 cursor-pointer">Terms & Conditions</button></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} TradeBridge Global. International B2B Trade Ecosystem.</span>
          <div className="flex items-center gap-4">
            <button onClick={() => onNavigate('login')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">Sign In</button>
            <span aria-hidden="true">·</span>
            <button onClick={() => onNavigate('register')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">Register Business</button>
          </div>
        </div>
      </div>
    </footer>
  );
};
