import React, { useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  Keyboard,
  LogOut,
  ChevronDown,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useFileManager } from '../context/FileManagerContext';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { DriveHubLogo } from './common/BrandGraphics';
import { toast } from 'sonner';

interface NavbarProps {
  onOpenUpload?: () => void;
  onOpenAddAccount?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenShortcuts?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenUpload,
  onOpenAddAccount,
  onOpenCommandPalette,
  onOpenShortcuts,
}) => {
  const {
    setCurrentTab,
    accounts,
    activeAccountId,
    setActiveAccountId,
  } = useFileManager();

  const { resolvedTheme, toggleTheme } = useTheme();
  const { user, isAdmin, logout, availableUsers, switchAccount } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#FFFFFF] dark:bg-[#121928] border-b border-[#DCE0EC] dark:border-[#222C42] transition-colors duration-150">
      <div className="h-full flex items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => setCurrentTab('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer shrink-0 rounded-md py-1 pr-2"
        >
          <DriveHubLogo className="w-7 h-7" />
          <span className="font-display text-[17px] leading-none font-semibold tracking-[-0.02em] text-[#16181D] dark:text-[#EEF0F4]">
            DriveHub
          </span>
        </button>

        {/* Command Search & Account Filter */}
        <div className="hidden lg:flex items-center gap-2.5 flex-1 max-w-xl mx-4">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="flex-1 h-9 flex items-center justify-between gap-2 px-3 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#4D5361] dark:text-[#A6AFBE] text-[13px] border border-[#DCE0EC] dark:border-[#222C42] transition-colors duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Search className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
                <span>Search files, Gmail accounts, or actions</span>
              </span>
              <kbd className="px-1.5 py-0.5 text-[11px] font-mono bg-[#FFFFFF] dark:bg-[#121928] text-[#767D8C] dark:text-[#A6AFBE] rounded border border-[#DCE0EC] dark:border-[#222C42]">
                ⌘K
              </kbd>
            </button>
          )}

          <select
            id="navbar-drive-filter"
            name="activeAccountId"
            aria-label="Filter by connected Gmail Drive account"
            value={activeAccountId}
            onChange={(e) => {
              const val = e.target.value;
              setActiveAccountId(val === 'ALL' ? 'ALL' : Number(val));
            }}
            className="h-9 px-3 rounded-lg text-[13px] font-medium bg-[#F5F6FA] dark:bg-[#0B101B] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] outline-none focus:border-[#1E4DD8] cursor-pointer"
          >
            <option value="ALL">All Drives ({accounts.length})</option>
            {accounts.map((acc) => (
              <option key={acc.localId} value={acc.localId}>
                {acc.badgeLabel} ({acc.displayEmail})
              </option>
            ))}
          </select>
        </div>

        {/* Utility Actions & Profile */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-[#4D5361] dark:text-[#A6AFBE] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] transition-colors duration-150 cursor-pointer"
              title="Search and commands"
            >
              <Search className="w-4 h-4 stroke-[1.5]" />
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setCurrentTab('admin')}
              className="hidden sm:inline-flex h-9 items-center gap-2 px-3 rounded-lg bg-[#E6F4F1] dark:bg-[#0F2A2A] border border-[#0E7C7B]/25 dark:border-[#2DD4BF]/25 text-[#0E7C7B] dark:text-[#2DD4BF] text-[13px] font-medium hover:opacity-90 transition-opacity duration-150 cursor-pointer"
              title="Sole Administrator Console"
            >
              <ShieldAlert className="w-4 h-4 stroke-[1.5]" />
              <span>Admin</span>
            </button>
          )}

          {onOpenUpload && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="hidden sm:inline-flex h-9 items-center gap-2 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#173EB3] text-white text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <Upload className="w-4 h-4 stroke-[1.5]" />
              <span>Upload</span>
            </button>
          )}

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="hidden md:inline-flex w-9 h-9 items-center justify-center rounded-lg text-[#767D8C] dark:text-[#737D91] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="w-4 h-4 stroke-[1.5]" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#767D8C] dark:text-[#737D91] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer"
            title={`Theme: ${resolvedTheme}`}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 stroke-[1.5]" />
            ) : (
              <Moon className="w-4 h-4 stroke-[1.5]" />
            )}
          </button>

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="h-9 flex items-center gap-2 px-2 rounded-lg hover:bg-[#ECEFF6] dark:hover:bg-[#192236] transition-colors duration-150 cursor-pointer"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-7 h-7 rounded-md object-cover border border-[#DCE0EC] dark:border-[#222C42]"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-md bg-[#1E4DD8] text-white flex items-center justify-center text-[12px] font-medium">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] hidden md:inline max-w-[140px] truncate">
                  {user.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
              </button>

              {isUserMenuOpen && (
                <div
                  onMouseLeave={() => setIsUserMenuOpen(false)}
                  className="absolute right-0 top-full mt-2 w-64 bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl shadow-[0_12px_32px_rgba(11,16,27,0.12)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.45)] py-2 z-50 text-[13px] space-y-1"
                >
                  <div className="px-3.5 py-2 border-b border-[#DCE0EC] dark:border-[#222C42]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate">
                        {user.name}
                      </p>
                      {isAdmin && (
                        <span className="text-[11px] font-medium text-[#0E7C7B] dark:text-[#2DD4BF]">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#767D8C] dark:text-[#737D91] truncate">
                      {user.email}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentTab('accounts');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] flex items-center justify-between cursor-pointer"
                  >
                    <span>Gmail Drives</span>
                    <span className="text-[12px] font-mono tabular-nums text-[#767D8C] dark:text-[#737D91]">
                      {accounts.length}
                    </span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentTab('admin');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] text-[#0E7C7B] dark:text-[#2DD4BF] font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4 stroke-[1.5]" />
                      <span>Admin security console</span>
                    </button>
                  )}

                  {onOpenAddAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onOpenAddAccount();
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] text-[#1E4DD8] dark:text-[#5B8DEF] font-medium cursor-pointer"
                    >
                      Connect Gmail Drive
                    </button>
                  )}

                  {availableUsers.length > 1 && (
                    <div className="pt-1 border-t border-[#DCE0EC] dark:border-[#222C42]">
                      <span className="px-3.5 py-1 text-[12px] text-[#767D8C] dark:text-[#737D91] block">
                        Switch workspace user
                      </span>
                      {availableUsers
                        .filter((u) => u.id !== user.id)
                        .map((other) => (
                          <button
                            key={other.id}
                            type="button"
                            onClick={async () => {
                              setIsUserMenuOpen(false);
                              try {
                                await switchAccount(other.id);
                              } catch (err: unknown) {
                                toast.error(
                                  err instanceof Error ? err.message : 'Unable to switch user session'
                                );
                              }
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] text-[#4D5361] dark:text-[#A6AFBE] truncate cursor-pointer"
                          >
                            {other.name} ({other.email})
                          </button>
                        ))}
                    </div>
                  )}

                  <div className="pt-1 border-t border-[#DCE0EC] dark:border-[#222C42]">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentTab('legal');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] text-[#4D5361] dark:text-[#A6AFBE] cursor-pointer"
                    >
                      Privacy and legal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        logout();
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] text-[#C83232] dark:text-[#F87171] font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 stroke-[1.5]" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
