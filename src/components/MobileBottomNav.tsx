import React from 'react';
import {
  Folder,
  Image,
  Search,
  HardDrive,
  Menu,
} from 'lucide-react';
import { useFileManager, NavigationTab } from '../context/FileManagerContext';
import { AccountState } from '../types';

interface MobileBottomNavProps {
  onOpenMoreMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenMoreMenu }) => {
  const {
    currentTab,
    setCurrentTab,
    setCurrentFolderId,
    setSearchQuery,
    setFilterOption,
    setActiveProvider,
    accounts,
    files,
    syncStatuses,
    syncAllAccounts,
    pendingOperations,
  } = useFileManager();

  const handleTabClick = (tab: NavigationTab) => {
    setCurrentTab(tab);
    if (tab === 'files') {
      setCurrentFolderId(null);
      setSearchQuery('');
      setFilterOption('all');
      setActiveProvider('ALL');
      if (accounts.length > 0 && files.length === 0) {
        void syncAllAccounts().catch(() => {});
      }
    }
  };

  const hasSyncAlert = accounts.some(
    (acc) =>
      acc.state !== AccountState.CONNECTED ||
      syncStatuses[acc.localId]?.status === 'error'
  );

  const pendingOpsCount = pendingOperations.filter(
    (op) => op.state === 'QUEUED' || op.state === 'RUNNING' || op.outcomeUncertain
  ).length;

  return (
    <nav className="border-t border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] px-2 py-1 flex items-center justify-around z-30 select-none">
      <button
        type="button"
        onClick={() => handleTabClick('files')}
        className={`relative flex flex-col items-center justify-center py-1 px-3 rounded-lg transition-colors duration-150 min-w-[56px] min-h-[44px] cursor-pointer ${
          currentTab === 'files'
            ? 'text-[#1E4DD8] dark:text-[#5B8DEF] font-medium'
            : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
        }`}
      >
        <Folder className="w-[18px] h-[18px] stroke-[1.5]" />
        <span className="text-[11px] mt-0.5">Files</span>
        {hasSyncAlert && (
          <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#e5484d]" />
        )}
      </button>

      <button
        type="button"
        onClick={() => handleTabClick('gallery')}
        className={`flex flex-col items-center justify-center py-1 px-3 rounded-lg transition-colors duration-150 min-w-[56px] min-h-[44px] cursor-pointer ${
          currentTab === 'gallery'
            ? 'text-[#1E4DD8] dark:text-[#5B8DEF] font-medium'
            : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
        }`}
      >
        <Image className="w-[18px] h-[18px] stroke-[1.5]" />
        <span className="text-[11px] mt-0.5">Gallery</span>
      </button>

      <button
        type="button"
        onClick={() => handleTabClick('search')}
        className={`flex flex-col items-center justify-center py-1 px-3 rounded-lg transition-colors duration-150 min-w-[56px] min-h-[44px] cursor-pointer ${
          currentTab === 'search'
            ? 'text-[#1E4DD8] dark:text-[#5B8DEF] font-medium'
            : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
        }`}
      >
        <Search className="w-[18px] h-[18px] stroke-[1.5]" />
        <span className="text-[11px] mt-0.5">Search</span>
      </button>

      <button
        type="button"
        onClick={() => handleTabClick('quotas')}
        className={`flex flex-col items-center justify-center py-1 px-3 rounded-lg transition-colors duration-150 min-w-[56px] min-h-[44px] cursor-pointer ${
          currentTab === 'quotas'
            ? 'text-[#1E4DD8] dark:text-[#5B8DEF] font-medium'
            : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
        }`}
      >
        <HardDrive className="w-[18px] h-[18px] stroke-[1.5]" />
        <span className="text-[11px] mt-0.5">Storage</span>
      </button>

      <button
        type="button"
        onClick={onOpenMoreMenu}
        className="flex flex-col items-center justify-center py-1 px-3 rounded-lg transition-colors duration-150 min-w-[56px] min-h-[44px] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] relative cursor-pointer"
      >
        <Menu className="w-[18px] h-[18px] stroke-[1.5]" />
        <span className="text-[11px] mt-0.5">More</span>
        {pendingOpsCount > 0 && (
          <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#e5484d]" />
        )}
      </button>
    </nav>
  );
};
