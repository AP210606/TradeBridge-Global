import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, KeyRound, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { BusinessRole } from '../types/trade';

const ROLE_OPTIONS: Array<{ value: Exclude<BusinessRole, 'super_admin'>; label: string }> = [
  { value: 'importer', label: 'Importer / Buyer' },
  { value: 'exporter', label: 'Exporter' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'supplier', label: 'Supplier / Wholesaler' },
  { value: 'logistics_company', label: 'Logistics Company' },
  { value: 'customs_broker', label: 'Customs Broker' },
  { value: 'inspection_agency', label: 'Inspection Agency' },
];

export const AuthViews: React.FC<{
  initialMode?: 'login' | 'register' | 'forgot' | 'admin-setup';
  inviteToken?: string;
  onSuccess: () => void;
  onSwitchPage: (mode: 'login' | 'register') => void;
}> = ({ initialMode = 'login', inviteToken = '', onSuccess, onSwitchPage }) => {
  const { setSession, notify, needsAdminSetup, hasEnvPasscode, refreshBootstrapStatus } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'verify' | 'admin-setup'>(
    initialMode === 'register' ? 'register' : needsAdminSetup && initialMode === 'admin-setup' ? 'admin-setup' : 'login'
  );
  const [busy, setBusy] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [primaryRole, setPrimaryRole] = useState<Exclude<BusinessRole, 'super_admin'>>('exporter');
  const [selectedRoles, setSelectedRoles] = useState<Array<Exclude<BusinessRole, 'super_admin'>>>(['exporter']);
  const [companyName, setCompanyName] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [website, setWebsite] = useState('');
  const [inviteCode, setInviteCode] = useState(inviteToken);

  // Forgot/Reset & Email verify
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  const toggleBusinessRole = (r: Exclude<BusinessRole, 'super_admin'>) => {
    setSelectedRoles((prev) =>
      prev.includes(r) ? (prev.length > 1 ? prev.filter((x) => x !== r) : prev) : [...prev, r]
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      setSession(data);
      notify('Signed in successfully.', 'success');
      onSuccess();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          fullName,
          phone,
          role: primaryRole,
          invitationToken: inviteCode || undefined,
          company: companyName
            ? {
                name: companyName,
                businessTypes: selectedRoles,
                registrationCountry: country,
                city,
                registeredAddress: address,
                phoneNumber: phone || '+000000000',
                website,
              }
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      setSession(data);
      if (data.emailVerificationToken) {
        setVerifyToken(data.emailVerificationToken);
      }
      notify('Business account created. Complete verification in your workspace.', 'success');
      onSuccess();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          fullName: fullName || 'Platform Administrator',
          passcode: adminPasscode || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin initialization failed');
      setSession(data);
      await refreshBootstrapStatus();
      notify('Super Admin initialized and signed in.', 'success');
      onSuccess();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      if (data.devResetToken) setResetToken(data.devResetToken);
      notify(data.message, 'info');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');
      notify('Password reset complete. You may sign in now.', 'success');
      setMode('login');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: verifyToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      notify('Email verified.', 'success');
      setMode('login');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      {needsAdminSetup && mode !== 'admin-setup' && (
        <div className="mb-8 p-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-semibold text-slate-900 dark:text-white">First-Run Platform Setup Available</div>
              <p className="text-slate-600 dark:text-slate-300">
                No Super Admin account exists yet. Claim the initial administrator profile to manage verification approvals and platform settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMode('admin-setup')}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Claim Super Admin
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
              {mode === 'login' && 'Sign in to TradeBridge Global'}
              {mode === 'register' && 'Register Your Global Trade Company'}
              {mode === 'forgot' && 'Reset Account Password'}
              {mode === 'verify' && 'Verify Business Email'}
              {mode === 'admin-setup' && 'Initialize Super Admin Account'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {mode === 'login' && 'Access your importer, exporter, logistics, customs, or admin workspace.'}
              {mode === 'register' && 'Support multiple business roles under a single verified company profile.'}
              {mode === 'admin-setup' && 'One-time setup that locks automatically after the first Super Admin is created.'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                onSwitchPage('login');
              }}
              className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                mode === 'login' ? 'bg-[#0F172A] text-white dark:bg-teal-600' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                onSwitchPage('register');
              }}
              className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                mode === 'register' ? 'bg-[#0F172A] text-white dark:bg-teal-600' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Register Business
            </button>
          </div>
        </div>

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Business Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ops@company.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <button type="button" onClick={() => setMode('forgot')} className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
                Forgot password?
              </button>
              <button type="button" onClick={() => setMode('verify')} className="text-slate-500 hover:underline cursor-pointer">
                Verify email token
              </button>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {busy ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contact Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Business Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password (min 8 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Phone Number *</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98250 00000"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Primary Account Role & Additional Business Capabilities (Multi-Role Supported)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ROLE_OPTIONS.map((opt) => {
                  const checked = selectedRoles.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        toggleBusinessRole(opt.value);
                        setPrimaryRole(opt.value);
                      }}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                        checked
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Company Registration Details</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Registered Company Name *</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Registration Country *</label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India, Germany, United States..."
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Registered Address *</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Website</label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://company.example"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Invitation Code (Optional)</label>
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {busy ? 'Creating Account...' : 'Create Free Business Account'}
            </button>
          </form>
        )}

        {mode === 'admin-setup' && (
          <form onSubmit={handleBootstrapAdmin} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Administrator Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Chief Trade Administrator"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Strong Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            {hasEnvPasscode && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Admin Bootstrap Passcode</label>
                <input
                  type="password"
                  required
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F172A] hover:bg-slate-800 dark:bg-teal-600 rounded-lg cursor-pointer"
            >
              {busy ? 'Initializing...' : 'Initialize Super Admin'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <KeyRound className="w-4 h-4 text-teal-600" />
                Request Password Reset Token
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Account email"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg cursor-pointer">
                Request Reset
              </button>
            </form>
            <form onSubmit={handleReset} className="space-y-4">
              <div className="text-sm font-semibold">Complete Password Reset</div>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Reset token"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg cursor-pointer">
                Update Password
              </button>
            </form>
          </div>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerifyEmail} className="space-y-4 max-w-md">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MailCheck className="w-4 h-4 text-teal-600" />
              Verify Email Address
            </div>
            <input
              type="text"
              required
              value={verifyToken}
              onChange={(e) => setVerifyToken(e.target.value)}
              placeholder="Paste verification token"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg cursor-pointer">
              Verify Email
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
