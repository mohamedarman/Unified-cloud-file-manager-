import React, { useState } from 'react';
import {
  Folder,
  Image,
  Search,
  HardDrive,
  Settings,
  HelpCircle,
  Scale,
  PanelLeftClose,
  PanelLeft,
  UserPlus,
  Star,
  Trash2,
  Users,
  ListRestart,
  WifiOff,
  ShieldCheck,
  LayoutDashboard,
  ShieldAlert,
} from 'lucide-react';
import { useFileManager, NavigationTab } from '../context/FileManagerContext';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  onOpenAddAccount?: () => void;
  onOpenTour?: () => void;
}

interface NavItem {
  id: NavigationTab;
  label: string;
  icon: React.ReactNode;
  count?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenAddAccount }) => {
  const { currentTab, setCurrentTab, setCurrentFolderId, files, accounts, pendingOperations } =
    useFileManager();
  const { isAdmin } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleNav = (tab: NavigationTab) => {
    setCurrentTab(tab);
    if (tab === 'files') {
      setCurrentFolderId(null);
    }
  };

  const navSections: NavSection[] = [
    {
      title: 'Drive workspace',
      items: [
        {
          id: 'dashboard',
          label: 'Overview',
          icon: <LayoutDashboard className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
        {
          id: 'files',
          label: 'All Drive files',
          icon: <Folder className="w-4 h-4 stroke-[1.5] shrink-0" />,
          count: files.filter((f) => !f.isTrashed).length,
        },
        {
          id: 'starred',
          label: 'Starred',
          icon: <Star className="w-4 h-4 stroke-[1.5] shrink-0" />,
          count: files.filter((f) => f.isStarred && !f.isTrashed).length,
        },
        {
          id: 'gallery',
          label: 'Media gallery',
          icon: <Image className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
        {
          id: 'search',
          label: 'Cross-Gmail search',
          icon: <Search className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
        {
          id: 'offline',
          label: 'Offline cache',
          icon: <WifiOff className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
        {
          id: 'trash',
          label: 'Trash',
          icon: <Trash2 className="w-4 h-4 stroke-[1.5] shrink-0" />,
          count: files.filter((f) => f.isTrashed).length,
        },
      ],
    },
    {
      title: 'Accounts & governance',
      items: [
        {
          id: 'accounts',
          label: 'Gmail Drives',
          icon: <Users className="w-4 h-4 stroke-[1.5] shrink-0" />,
          count: accounts.length,
        },
        {
          id: 'quotas',
          label: 'Drive quotas',
          icon: <HardDrive className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
        {
          id: 'operations',
          label: 'Sync queue',
          icon: <ListRestart className="w-4 h-4 stroke-[1.5] shrink-0" />,
          count: pendingOperations.length,
        },
        {
          id: 'security',
          label: 'Security & audit',
          icon: <ShieldCheck className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
        ...(isAdmin
          ? [
              {
                id: 'admin' as NavigationTab,
                label: 'Admin console',
                icon: <ShieldAlert className="w-4 h-4 stroke-[1.5] shrink-0" />,
              },
            ]
          : []),
        {
          id: 'settings',
          label: 'Settings',
          icon: <Settings className="w-4 h-4 stroke-[1.5] shrink-0" />,
        },
      ],
    },
  ];

  return (
    <aside
      className={`${
        isCollapsed ? 'w-16' : 'w-60'
      } bg-[#F5F6FA] dark:bg-[#0B101B] border-r border-[#DCE0EC] dark:border-[#222C42] hidden md:flex flex-col shrink-0 h-full min-h-0 select-none transition-[width] duration-150`}
    >
      {/* Sidebar Collapse Toggle */}
      <div className="h-11 px-4 border-b border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between shrink-0">
        {!isCollapsed && (
          <span className="text-[12px] font-medium text-[#767D8C] dark:text-[#737D91]">
            Archive index
          </span>
        )}
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#767D8C] dark:text-[#737D91] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer ml-auto"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? (
            <PanelLeft className="w-4 h-4 stroke-[1.5]" />
          ) : (
            <PanelLeftClose className="w-4 h-4 stroke-[1.5]" />
          )}
        </button>
      </div>

      {/* Main Navigation — Left Cobalt Rule Rail */}
      <nav aria-label="Primary sidebar navigation" className="py-3 px-3 flex-1 min-h-0 overflow-y-auto">
        {navSections.map((sec, idx) => (
          <div key={sec.title} className={idx > 0 ? 'mt-4' : ''}>
            {!isCollapsed && (
              <div className="px-2.5 mb-1 text-[12px] font-medium text-[#767D8C] dark:text-[#737D91]">
                {sec.title}
              </div>
            )}
            <div className="space-y-0.5">
              {sec.items.map((item) => {
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full h-8 flex items-center justify-between px-2.5 text-[13px] transition-colors duration-150 cursor-pointer border-l-2 rounded-r-md ${
                      isActive
                        ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] font-medium'
                        : 'border-transparent text-[#4D5361] dark:text-[#A6AFBE] font-normal hover:bg-[#ECEFF6] dark:hover:bg-[#192236] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                    }`}
                    title={item.label}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'text-[#1E4DD8] dark:text-[#5B8DEF]'
                            : 'text-[#767D8C] dark:text-[#737D91]'
                        }`}
                      >
                        {item.icon}
                      </span>
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </div>

                    {!isCollapsed && item.count !== undefined && (
                      <span className="text-[12px] font-mono tabular-nums text-[#767D8C] dark:text-[#737D91]">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Footer Actions */}
      <div className="p-2.5 border-t border-[#DCE0EC] dark:border-[#222C42] space-y-0.5 shrink-0">
        {onOpenAddAccount && !isCollapsed && (
          <button
            type="button"
            onClick={onOpenAddAccount}
            className="w-full h-8 flex items-center gap-2.5 px-3 mb-1.5 rounded-lg text-[13px] font-medium bg-[#1E4DD8] hover:bg-[#173EB3] text-white transition-colors duration-150 cursor-pointer"
          >
            <span className="w-5 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4 stroke-[1.5]" />
            </span>
            <span>Connect Gmail</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleNav('legal')}
          className={`w-full h-8 flex items-center gap-2.5 px-2.5 text-[13px] border-l-2 rounded-r-md transition-colors duration-150 cursor-pointer ${
            currentTab === 'legal'
              ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] font-medium'
              : 'border-transparent text-[#4D5361] dark:text-[#A6AFBE] hover:bg-[#ECEFF6] dark:hover:bg-[#192236]'
          }`}
          title="Legal and privacy"
        >
          <span className="w-5 flex items-center justify-center shrink-0 text-[#767D8C] dark:text-[#737D91]">
            <Scale className="w-4 h-4 stroke-[1.5]" />
          </span>
          {!isCollapsed && <span>Legal & privacy</span>}
        </button>

        <button
          type="button"
          onClick={() => handleNav('help')}
          className={`w-full h-8 flex items-center gap-2.5 px-2.5 text-[13px] border-l-2 rounded-r-md transition-colors duration-150 cursor-pointer ${
            currentTab === 'help'
              ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] font-medium'
              : 'border-transparent text-[#4D5361] dark:text-[#A6AFBE] hover:bg-[#ECEFF6] dark:hover:bg-[#192236]'
          }`}
          title="Help and documentation"
        >
          <span className="w-5 flex items-center justify-center shrink-0 text-[#767D8C] dark:text-[#737D91]">
            <HelpCircle className="w-4 h-4 stroke-[1.5]" />
          </span>
          {!isCollapsed && <span>Help & docs</span>}
        </button>
      </div>
    </aside>
  );
};
