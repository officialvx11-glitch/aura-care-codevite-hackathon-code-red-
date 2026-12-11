import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';

interface WorkspacePreferences {
  autoRefreshIntervalSec: 0 | 30 | 60;
  tableDensity: 'comfortable' | 'compact';
  showMaskedPiiNotice: boolean;
}

const PREF_STORAGE_KEY = 'aura_staff_workspace_prefs_v1';

export function StaffSettingsPage() {
  const { user, isAdmin, staffRole } = useAuth();
  const { healthSnapshot, isServerStaff, integrations, refreshAll } = useHospital();

  const [prefs, setPrefs] = useState<WorkspacePreferences>(() => {
    try {
      const raw = localStorage.getItem(PREF_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
        return {
          autoRefreshIntervalSec:
            parsed.autoRefreshIntervalSec === 30 || parsed.autoRefreshIntervalSec === 60
              ? parsed.autoRefreshIntervalSec
              : 0,
          tableDensity: parsed.tableDensity === 'compact' ? 'compact' : 'comfortable',
          showMaskedPiiNotice: parsed.showMaskedPiiNotice !== false,
        };
      }
    } catch {
      // ignore storage read issues
    }
    return {
      autoRefreshIntervalSec: 0,
      tableDensity: 'comfortable',
      showMaskedPiiNotice: true,
    };
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!prefs.autoRefreshIntervalSec) return;
    const timer = window.setInterval(() => {
      void refreshAll();
    }, prefs.autoRefreshIntervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [prefs.autoRefreshIntervalSec, refreshAll]);

  const handleSavePrefs = () => {
    try {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(prefs));
      setSavedNotice('Staff workstation preferences saved locally in this browser.');
    } catch {
      setSavedNotice('Unable to persist local preference storage in this browser context.');
    }
  };

  const limits = healthSnapshot?.runtimeLimits ?? {
    timeoutMs: 15000,
    maxRetries: 2,
    rateLimitPerMin: 20,
  };

  return (
    <div>
      <PageHeader
        kicker="Staff Platform · Workspace & Access Governance"
        title="Staff Workstation Settings"
        description="Review verified RBAC authorization, active server safety & rate limits, and workstation display preferences. API credentials remain strictly server-managed."
      />

      {savedNotice ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-4 mb-6 text-xs text-[#172C28] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#174C43] shrink-0" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* RBAC & Identity Panel */}
        <section className="lg:col-span-6 border border-[#172C28]/12 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#174C43]" />
              <h2 className="font-display text-2xl text-[#172C28]">Staff Authorization &amp; RBAC</h2>
            </div>
            <StatusIndicator
              tone={isServerStaff ? 'connected' : 'warning'}
              label={isServerStaff ? 'Verified Staff' : 'Non-Staff Account'}
            />
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-3.5">
              <dt className="text-[#4A5D59] mb-1">Authenticated Email</dt>
              <dd className="font-mono text-[#172C28] break-all">{user?.email || 'Not signed in'}</dd>
            </div>
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-3.5">
              <dt className="text-[#4A5D59] mb-1">Server RBAC Role</dt>
              <dd className="font-mono text-[#172C28] uppercase">
                {isAdmin ? 'Admin Supervisor' : isServerStaff ? staffRole || 'Staff' : 'Read-Only / Restricted'}
              </dd>
            </div>
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-3.5">
              <dt className="text-[#4A5D59] mb-1">Active LLM Policy Tier</dt>
              <dd className="font-mono text-[#172C28]">
                {healthSnapshot?.geminiModel || 'gemini-3.1-flash-lite'}
              </dd>
            </div>
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-3.5">
              <dt className="text-[#4A5D59] mb-1">Safety &amp; Rate Limits</dt>
              <dd className="font-mono text-[#172C28] tabular-nums">
                {limits.rateLimitPerMin} turns/min · {limits.timeoutMs}ms · {limits.maxRetries} retries
              </dd>
            </div>
          </dl>

          <div className="border border-[#172C28]/12 bg-[#F5F3ED]/50 p-4 text-xs text-[#4A5D59] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#174C43] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Gemini, Firebase, and Sarvam credentials are isolated on the Node.js server and never
              editable from browser UI. Contact the project administrator to manage{' '}
              <span className="font-mono text-[#172C28]">staff_profiles</span> RBAC membership or
              environment secrets.
            </p>
          </div>
        </section>

        {/* Browser Workstation Preferences */}
        <section className="lg:col-span-6 border border-[#172C28]/12 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#174C43]" />
              <h2 className="font-display text-2xl text-[#172C28]">Workstation Preferences</h2>
            </div>
            <span className="font-mono text-[11px] text-[#4A5D59]">Local Browser Profile</span>
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <label
                htmlFor="pref-refresh"
                className="block text-xs font-semibold text-[#172C28] mb-1.5"
              >
                Background Workspace Polling Interval
              </label>
              <select
                id="pref-refresh"
                value={prefs.autoRefreshIntervalSec}
                onChange={(e) =>
                  setPrefs((prev) => ({
                    ...prev,
                    autoRefreshIntervalSec: Number(e.target.value) as 0 | 30 | 60,
                  }))
                }
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2.5 text-sm min-h-[44px]"
              >
                <option value={0}>Real-time Firestore listeners only (Recommended)</option>
                <option value={30}>Poll full catalog &amp; health every 30 seconds</option>
                <option value={60}>Poll full catalog &amp; health every 60 seconds</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pref-density"
                className="block text-xs font-semibold text-[#172C28] mb-1.5"
              >
                Operational Table Density
              </label>
              <select
                id="pref-density"
                value={prefs.tableDensity}
                onChange={(e) =>
                  setPrefs((prev) => ({
                    ...prev,
                    tableDensity: e.target.value as 'comfortable' | 'compact',
                  }))
                }
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2.5 text-sm min-h-[44px]"
              >
                <option value="comfortable">Comfortable (Architectural spacing)</option>
                <option value="compact">Compact (High-density supervisor scan)</option>
              </select>
            </div>

            <label className="flex items-start gap-3 text-xs text-[#172C28] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.showMaskedPiiNotice}
                onChange={(e) =>
                  setPrefs((prev) => ({ ...prev, showMaskedPiiNotice: e.target.checked }))
                }
                className="mt-0.5"
              />
              <span>
                Display synthetic-identity &amp; redacted-audit reminder across staff tables.
              </span>
            </label>
          </div>

          <div className="pt-3 border-t border-[#172C28]/10 flex items-center justify-between gap-4">
            <span className="font-mono text-xs text-[#4A5D59] tabular-nums">
              {integrations.filter((i) => i.configured).length}/{integrations.length} services
              configured
            </span>
            <button
              type="button"
              onClick={handleSavePrefs}
              className="glass-btn-primary px-5 py-2.5 text-xs font-medium min-h-[44px]"
            >
              Save Preferences
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
