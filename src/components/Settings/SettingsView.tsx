import React, { useState } from 'react';
import {
  Settings,
  User,
  Bell,
  Smartphone,
  HardDrive,
  Trash2,
  RotateCcw,
  Check,
  Moon,
  Sun,
  Monitor,
  Shield,
  Layers,
  Info,
  Laptop,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFileManager } from '../../context/FileManagerContext';
import { useTheme, ThemeMode } from '../../context/ThemeContext';
import { toast } from 'sonner';

export const SettingsView: React.FC = () => {
  const { user } = useAuth();
  const {
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    resetAllData,
    evictOfflineCache,
    setCurrentTab,
    isMobilePreview,
    setIsMobilePreview,
  } = useFileManager();

  const { themeMode, setThemeMode, resolvedTheme } = useTheme();

  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    try {
      const stored = localStorage.getItem('ucfm_notifications_enabled');
      return stored === null ? true : stored === 'true';
    } catch {
      return true;
    }
  });
  const [offlineSyncWifiOnly, setOfflineSyncWifiOnly] = useState(() => {
    try {
      const stored = localStorage.getItem('ucfm_wifi_only_sync');
      return stored === null ? true : stored === 'true';
    } catch {
      return true;
    }
  });
  const [cacheCleared, setCacheCleared] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleClearCache = async () => {
    await evictOfflineCache();
    setCacheCleared(true);
    toast.success('Offline file byte cache cleared.');
    setTimeout(() => setCacheCleared(false), 2500);
  };

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('ucfm_notifications_enabled', String(notificationsEnabled));
      localStorage.setItem('ucfm_wifi_only_sync', String(offlineSyncWifiOnly));
    } catch {
      // Ignore storage quota errors
    }
    setSaveSuccess(true);
    toast.success('Preferences saved.');
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 pb-28 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="pb-6 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <h1 className="font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-[#16181D] dark:text-[#EEF0F4]">
            Settings
          </h1>
          <p className="text-[14px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
            Appearance, offline cache, mobile viewport, and workspace preferences
          </p>
        </div>

        {/* Theme & Appearance */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-4 transition-colors duration-150">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                Theme
              </h2>
              <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5">
                Select surface palette
              </p>
            </div>

            <span className="text-[12px] font-mono text-[#5A606D] dark:text-[#9DA7BB]">
              Active: {resolvedTheme === 'dark' ? 'Obsidian' : 'Mineral Paper'}
            </span>
          </div>

          {/* Theme Option Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* LIGHT */}
            <button
              type="button"
              onClick={() => setThemeMode('light')}
              className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-colors duration-150 cursor-pointer ${
                themeMode === 'light'
                  ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#EFF4FF] dark:bg-[#182236]'
                  : 'border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] hover:border-[#B5C0D6] dark:hover:border-[#344363]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#5A606D] dark:text-[#9DA7BB]">
                    <Sun className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  {themeMode === 'light' && (
                    <span className="w-5 h-5 rounded-full bg-[#1E4DD8] text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[2]" />
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                    Light
                  </h4>
                  <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5 leading-snug">
                    Mineral paper surface tailored for bright rooms.
                  </p>
                </div>
              </div>

              <div className="mt-3 p-1.5 rounded-lg bg-[#F5F6FA] border border-[#DCE0EC] space-y-1">
                <div className="h-1.5 bg-[#DCE0EC] rounded-xs w-3/4" />
                <div className="h-1.5 bg-[#1E4DD8] rounded-xs w-1/2" />
              </div>
            </button>

            {/* DARK */}
            <button
              type="button"
              onClick={() => setThemeMode('dark')}
              className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-colors duration-150 cursor-pointer ${
                themeMode === 'dark'
                  ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#EFF4FF] dark:bg-[#182236]'
                  : 'border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] hover:border-[#B5C0D6] dark:hover:border-[#344363]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#5A606D] dark:text-[#9DA7BB]">
                    <Moon className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  {themeMode === 'dark' && (
                    <span className="w-5 h-5 rounded-full bg-[#1E4DD8] text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[2]" />
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                    Dark
                  </h4>
                  <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5 leading-snug">
                    Deep Prussian obsidian surface built for low light.
                  </p>
                </div>
              </div>

              <div className="mt-3 p-1.5 rounded-lg bg-[#0B101B] border border-[#222C42] space-y-1">
                <div className="h-1.5 bg-[#222C42] rounded-xs w-3/4" />
                <div className="h-1.5 bg-[#5B8DEF] rounded-xs w-1/2" />
              </div>
            </button>

            {/* SYSTEM */}
            <button
              type="button"
              onClick={() => setThemeMode('system')}
              className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-colors duration-150 cursor-pointer ${
                themeMode === 'system'
                  ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#EFF4FF] dark:bg-[#182236]'
                  : 'border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] hover:border-[#B5C0D6] dark:hover:border-[#344363]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#5A606D] dark:text-[#9DA7BB]">
                    <Monitor className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  {themeMode === 'system' && (
                    <span className="w-5 h-5 rounded-full bg-[#1E4DD8] text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[2]" />
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                    System
                  </h4>
                  <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5 leading-snug">
                    Matches your OS light and dark appearance setting.
                  </p>
                </div>
              </div>

              <div className="mt-3 p-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#ECEEF4] dark:bg-[#121928] space-y-1">
                <div className="h-1.5 bg-[#8E95A2]/50 rounded-xs w-3/4" />
                <div className="h-1.5 bg-[#1E4DD8] dark:bg-[#5B8DEF] rounded-xs w-1/2" />
              </div>
            </button>
          </div>
        </div>

        {/* User Profile */}
        {user && (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-4 transition-colors duration-150">
            <h2 className="text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
              Signed-in profile
            </h2>

            <div className="flex items-center gap-4">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-12 h-12 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#1E4DD8] dark:bg-[#5B8DEF] text-white dark:text-[#0B101B] font-semibold flex items-center justify-center text-[18px]">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}

              <div className="space-y-0.5">
                <h3 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-[15px]">{user.name}</h3>
                <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">{user.email}</p>
                <span className="inline-block text-[12px] font-mono text-[#0E7C7B] dark:text-[#2DD4BF]">
                  {user.provider} verified
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Browsing Preferences */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-4 transition-colors duration-150">
          <h2 className="font-display text-[15px] font-semibold text-[#16181D] dark:text-[#EEF0F4]">
            Display & browsing preferences
          </h2>

          <form onSubmit={handleSavePreferences} className="space-y-4 text-[13px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
                  Default file layout
                </label>
                <select
                  value={viewMode}
                  onChange={(e) => setViewMode(e.target.value as 'grid' | 'list')}
                  className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 py-2 text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF]"
                >
                  <option value="grid">Grid cards</option>
                  <option value="list">Table rows</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
                  Default sort order
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 py-2 text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF]"
                >
                  <option value="date_desc">Modified date (newest first)</option>
                  <option value="date_asc">Modified date (oldest first)</option>
                  <option value="name_asc">Name (A to Z)</option>
                  <option value="name_desc">Name (Z to A)</option>
                  <option value="size_desc">File size (largest first)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#ECEEF4] dark:border-[#222C42]">
              <label className="flex items-center justify-between p-2.5 rounded-lg hover:bg-[#F5F6FA] dark:hover:bg-[#182236] cursor-pointer transition-colors">
                <div>
                  <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] block">
                    Compact mobile viewport frame
                  </span>
                  <span className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px]">
                    Constrain desktop canvas to mobile width for responsive inspection
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isMobilePreview}
                  onChange={(e) => setIsMobilePreview(e.target.checked)}
                  className="w-4 h-4 accent-[#1E4DD8] rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-lg hover:bg-[#F5F6FA] dark:hover:bg-[#182236] cursor-pointer transition-colors">
                <div>
                  <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] block">
                    Background transfer notifications
                  </span>
                  <span className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px]">
                    Show progress and completion notices for uploads and downloads
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#1E4DD8] rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-lg hover:bg-[#F5F6FA] dark:hover:bg-[#182236] cursor-pointer transition-colors">
                <div>
                  <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] block">
                    Sync only on unmetered Wi-Fi
                  </span>
                  <span className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px]">
                    Avoid cellular data usage for heavy media previews
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={offlineSyncWifiOnly}
                  onChange={(e) => setOfflineSyncWifiOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#1E4DD8] rounded cursor-pointer"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              {saveSuccess && (
                <span className="text-[#0E7C7B] dark:text-[#2DD4BF] flex items-center gap-1.5 text-[12px] font-medium">
                  <Check className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span>Preferences saved</span>
                </span>
              )}
              <button
                type="submit"
                className="px-4 py-2 bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-[#FFFFFF] dark:text-[#0B101B] font-medium rounded-lg transition-colors cursor-pointer"
              >
                Save preferences
              </button>
            </div>
          </form>
        </div>

        {/* Cache and Storage Hygiene */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-[#16181D] dark:text-[#EEF0F4]">
            Local cache & data reset
          </h3>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#F5F6FA] dark:bg-[#0B101B] rounded-lg border border-[#DCE0EC] dark:border-[#222C42] text-[13px]">
            <div className="space-y-0.5">
              <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] block">
                Clear temporary preview cache
              </span>
              <p className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px]">
                Purges in-memory directory snapshots without disconnecting Gmail accounts.
              </p>
            </div>

            <button
              onClick={handleClearCache}
              disabled={cacheCleared}
              className="px-3 py-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] font-medium transition-colors text-[12px] shrink-0 cursor-pointer"
            >
              {cacheCleared ? 'Cache cleared' : 'Purge cache'}
            </button>
          </div>

          <div className="pt-3 border-t border-[#ECEEF4] dark:border-[#222C42] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
            <div>
              <span className="font-medium text-[#B91C1C] dark:text-[#F87171] block">
                Reset all local data
              </span>
              <span className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px]">
                Disconnects linked Drive accounts and clears locally cached metadata and offline snapshots.
              </span>
            </div>

            <button
              onClick={() => {
                resetAllData();
                toast.success('Local workspace data cleared.');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#FEF2F2] dark:bg-[#2A1416] hover:bg-[#FEE2E2] dark:hover:bg-[#3A1A1D] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#5F2226] font-medium transition-colors text-[12px] shrink-0 cursor-pointer"
            >
              Reset all
            </button>
          </div>
        </div>

        {/* Legal, Privacy & Cookie Preferences */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                Legal, privacy & disclosures
              </h3>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5">
                Compliance commitments and local storage controls
              </p>
            </div>
            <span className="text-[12px] font-mono px-2.5 py-0.5 rounded-full bg-[#F5F6FA] dark:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB] border border-[#DCE0EC] dark:border-[#222C42]">
              GDPR / CCPA
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.hash = '#/privacy';
                setCurrentTab('legal');
              }}
              className="p-3.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:border-[#1E4DD8] dark:hover:border-[#5B8DEF] bg-[#F5F6FA] dark:bg-[#0B101B] text-left transition-colors cursor-pointer group"
            >
              <div className="font-medium text-[13px] text-[#16181D] dark:text-[#EEF0F4] flex items-center justify-between">
                <span>Privacy Policy</span>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] group-hover:text-[#1E4DD8] dark:group-hover:text-[#5B8DEF]">Open</span>
              </div>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
                Read our client-side data minimization and Google API Limited Use commitments.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.hash = '#/terms';
                setCurrentTab('legal');
              }}
              className="p-3.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:border-[#1E4DD8] dark:hover:border-[#5B8DEF] bg-[#F5F6FA] dark:bg-[#0B101B] text-left transition-colors cursor-pointer group"
            >
              <div className="font-medium text-[13px] text-[#16181D] dark:text-[#EEF0F4] flex items-center justify-between">
                <span>Terms of Service</span>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] group-hover:text-[#1E4DD8] dark:group-hover:text-[#5B8DEF]">Open</span>
              </div>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
                Review software terms, cloud provider conditions, and acceptable use rules.
              </p>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 bg-[#F5F6FA] dark:bg-[#0B101B] rounded-lg border border-[#DCE0EC] dark:border-[#222C42] text-[13px]">
            <div>
              <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] block">
                Manage cookie & local storage consent
              </span>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                Reset your storage notice to review essential and preference storage options.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('ucfm_cookie_consent');
                toast.info('Storage consent preferences reset.');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] text-[12px] font-medium transition-colors cursor-pointer shrink-0"
            >
              Reconfigure
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
