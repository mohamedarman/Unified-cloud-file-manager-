import React from 'react';
import {
  X,
  HardDrive,
  ListRestart,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  RotateCcw,
  Unlink,
  ExternalLink,
  ChevronRight,
  LogOut,
  WifiOff,
  Settings,
  HelpCircle,
  Scale,
  Cloud,
} from 'lucide-react';
import { useFileManager, NavigationTab } from '../context/FileManagerContext';
import { useAuth } from '../context/AuthContext';
import { AccountState, PROVIDERS } from '../types';
import { humanReadableBytes } from '../utils/formatters';
import { toast } from 'sonner';

interface MobileMoreDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddAccount: () => void;
}

export const MobileMoreDrawer: React.FC<MobileMoreDrawerProps> = ({
  isOpen,
  onClose,
  onOpenAddAccount,
}) => {
  const {
    accounts,
    quotas,
    disconnectAccount,
    setCurrentTab,
    setCurrentFolderId,
    resetAllData,
  } = useFileManager();

  const { user, isAdmin, logout } = useAuth();

  if (!isOpen) return null;

  const navigateTo = (tab: NavigationTab) => {
    setCurrentTab(tab);
    if (tab === 'files') setCurrentFolderId(null);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B101B]/45 dark:bg-[#060913]/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] rounded-t-2xl sm:rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(11,16,27,0.2)] p-5 space-y-5 animate-in slide-in-from-bottom-5 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#ECEEF4] dark:border-[#222C42]">
          <h3 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-base">
            Workspace menu
          </h3>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {/* User Profile Card */}
        {user && (
          <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-10 h-10 rounded-full border border-[#DCE0EC] dark:border-[#222C42] object-cover shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#1E4DD8] dark:bg-[#5B8DEF] text-[#FFFFFF] dark:text-[#0B101B] font-semibold flex items-center justify-center text-sm shrink-0">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm truncate">{user.name}</p>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate">{user.email}</p>
              </div>
            </div>

            <button
              onClick={() => {
                onClose();
                logout();
              }}
              className="p-2 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1416] rounded-lg transition-colors cursor-pointer shrink-0"
              title="Sign out"
            >
              <LogOut className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        )}

        {/* All App Pages Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block">
              Destinations
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAddAccount();
              }}
              className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Connect Drive</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <button
              onClick={() => navigateTo('accounts')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <Cloud className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Drives ({accounts.length})</span>
            </button>

            <button
              onClick={() => navigateTo('quotas')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <HardDrive className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Quota governor</span>
            </button>

            <button
              onClick={() => navigateTo('starred')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <Star className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Starred</span>
            </button>

            <button
              onClick={() => navigateTo('offline')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <WifiOff className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Offline files</span>
            </button>

            <button
              onClick={() => navigateTo('operations')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <ListRestart className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Operations</span>
            </button>

            <button
              onClick={() => navigateTo('security')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Security log</span>
            </button>

            <button
              onClick={() => navigateTo('trash')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <Trash2 className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Trash</span>
            </button>

            <button
              onClick={() => navigateTo('settings')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <Settings className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Settings</span>
            </button>

            <button
              onClick={() => navigateTo('help')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Help</span>
            </button>

            <button
              onClick={() => navigateTo('legal')}
              className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4] text-left cursor-pointer"
            >
              <Scale className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
              <span className="truncate">Privacy & legal</span>
            </button>

            {isAdmin && (
              <button
                onClick={() => navigateTo('admin')}
                className="col-span-2 p-2.5 rounded-lg border border-[#A7F3D0] dark:border-[#1E4443] bg-[#ECFDF5] dark:bg-[#0D2626] hover:bg-[#D1FAE5] flex items-center gap-2 font-medium text-[#0E7C7B] dark:text-[#2DD4BF] text-left cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 stroke-[1.5] shrink-0" />
                <span className="truncate">Admin security console</span>
              </button>
            )}
          </div>
        </div>

        {/* Reset / Clear Data */}
        <div className="pt-3 border-t border-[#ECEEF4] dark:border-[#222C42] flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
          <span>Local workspace</span>
          <button
            onClick={() => {
              resetAllData();
              toast.success('Local workspace data cleared.');
              onClose();
            }}
            className="text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] flex items-center gap-1.5 font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Reset local data</span>
          </button>
        </div>
      </div>
    </div>
  );
};
