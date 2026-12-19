import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Command,
  Cloud,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Folder,
  Archive,
  HardDrive,
  Upload,
  FolderPlus,
  RefreshCw,
  Sun,
  Moon,
  Monitor,
  LayoutGrid,
  List,
  Shield,
  HelpCircle,
  Settings,
  Scale,
  ArrowRight,
  ExternalLink,
  Keyboard,
  X,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { CloudFile, PROVIDERS, ProviderId, cacheKey } from '../../types';
import { humanReadableBytes, formatDate } from '../../utils/formatters';
import { getFileTypeDetails } from '../FileBrowser/FileIcon';
import { toast } from 'sonner';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
  onOpenNewFolder: () => void;
  onOpenShortcuts: () => void;
}

interface PaletteAction {
  id: string;
  category: 'Actions' | 'Navigation' | 'Accounts' | 'System';
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onOpenUpload,
  onOpenNewFolder,
  onOpenShortcuts,
}) => {
  const {
    files,
    accounts,
    activeAccountId,
    setActiveAccountId,
    currentTab,
    setCurrentTab,
    viewMode,
    setViewMode,
    syncAllAccounts,
    setInspectedFile,
    navigateToFolder,
  } = useFileManager();

  const { isAdmin } = useAuth();
  const { themeMode, setThemeMode, resolvedTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input whenever opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global shortcut handler when palette is closed: Cmd+K / Ctrl+K or '/'
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If palette open, handle navigation
      if (isOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Actions list
  const systemActions: PaletteAction[] = useMemo(() => {
    return [
      {
        id: 'action-upload',
        category: 'Actions',
        title: 'Upload files',
        subtitle: 'Upload local files to active Drive',
        icon: <Upload className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: '⌘U',
        action: () => {
          onClose();
          onOpenUpload();
        },
      },
      {
        id: 'action-new-folder',
        category: 'Actions',
        title: 'New folder',
        subtitle: 'Create a directory in current folder',
        icon: <FolderPlus className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: '⌘⇧N',
        action: () => {
          onClose();
          onOpenNewFolder();
        },
      },
      {
        id: 'action-sync-all',
        category: 'Actions',
        title: 'Sync all Drive accounts',
        subtitle: 'Synchronize linked Gmail Drives',
        icon: <RefreshCw className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: '⌘R',
        action: () => {
          onClose();
          void syncAllAccounts()
            .then(() => {
              toast.success('All connected Gmail Drive accounts synchronized');
            })
            .catch((err: unknown) => {
              toast.error(
                err instanceof Error ? err.message : 'One or more Drive accounts failed to sync'
              );
            });
        },
      },
      {
        id: 'nav-dashboard',
        category: 'Navigation',
        title: 'Overview',
        subtitle: 'Google Drive workspace overview and quotas',
        icon: <Cloud className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: 'G D',
        action: () => {
          onClose();
          setCurrentTab('dashboard');
        },
      },
      {
        id: 'nav-files',
        category: 'Navigation',
        title: 'All Drive files',
        subtitle: 'Browse folders and files',
        icon: <Folder className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: 'G F',
        action: () => {
          onClose();
          setCurrentTab('files');
        },
      },
      {
        id: 'nav-gallery',
        category: 'Navigation',
        title: 'Media gallery',
        subtitle: 'Photos and videos across connected Drives',
        icon: <ImageIcon className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: 'G G',
        action: () => {
          onClose();
          setCurrentTab('gallery');
        },
      },
      {
        id: 'nav-quotas',
        category: 'Navigation',
        title: 'Drive quotas',
        subtitle: 'Per-Gmail storage breakdown',
        icon: <HardDrive className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: 'G Q',
        action: () => {
          onClose();
          setCurrentTab('quotas');
        },
      },
      {
        id: 'nav-accounts',
        category: 'Navigation',
        title: 'Connected Drives',
        subtitle: 'Manage Gmail Google Drive accounts',
        icon: <Cloud className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: 'G A',
        action: () => {
          onClose();
          setCurrentTab('accounts');
        },
      },
      ...(isAdmin
        ? [
            {
              id: 'nav-admin',
              category: 'System' as const,
              title: 'Admin console',
              subtitle: 'Verified sole administrator security overview',
              icon: <Shield className="w-4 h-4 stroke-[1.5] text-[#16a34a] dark:text-[#4cc38a]" />,
              action: () => {
                onClose();
                setCurrentTab('admin');
              },
            },
          ]
        : []),
      {
        id: 'nav-settings',
        category: 'Navigation',
        title: 'Settings',
        subtitle: 'Theme, preferences, and local cache',
        icon: <Settings className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: 'G S',
        action: () => {
          onClose();
          setCurrentTab('settings');
        },
      },
      {
        id: 'nav-security',
        category: 'Navigation',
        title: 'Security & audit log',
        subtitle: 'Redacted OAuth and file transfer audit trail',
        icon: <Shield className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        action: () => {
          onClose();
          setCurrentTab('security');
        },
      },
      {
        id: 'theme-sun',
        category: 'System',
        title: 'Switch to light theme',
        subtitle: 'Daylight neutral graphite surface',
        icon: <Sun className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        action: () => {
          onClose();
          setThemeMode('light');
          toast.success('Theme updated: Light');
        },
      },
      {
        id: 'theme-dark',
        category: 'System',
        title: 'Switch to dark theme',
        subtitle: 'Low-glare graphite surface',
        icon: <Moon className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        action: () => {
          onClose();
          setThemeMode('dark');
          toast.success('Theme updated: Dark');
        },
      },
      {
        id: 'theme-system',
        category: 'System',
        title: 'Switch to system theme',
        subtitle: 'Follow OS light or dark appearance',
        icon: <Monitor className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        action: () => {
          onClose();
          setThemeMode('system');
          toast.success('Theme updated: System default');
        },
      },
      {
        id: 'view-grid',
        category: 'System',
        title: 'Switch to grid view',
        subtitle: 'Card layout with thumbnail previews',
        icon: <LayoutGrid className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: '1',
        action: () => {
          onClose();
          setViewMode('grid');
        },
      },
      {
        id: 'view-list',
        category: 'System',
        title: 'Switch to list view',
        subtitle: 'Compact rows with dates and sizes',
        icon: <List className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: '2',
        action: () => {
          onClose();
          setViewMode('list');
        },
      },
      {
        id: 'shortcuts-modal',
        category: 'System',
        title: 'Keyboard shortcuts',
        subtitle: 'View available keyboard commands',
        icon: <Keyboard className="w-4 h-4 stroke-[1.5] text-[#737373] dark:text-[#85858b]" />,
        shortcut: '?',
        action: () => {
          onClose();
          onOpenShortcuts();
        },
      },
    ];
  }, [
    onClose,
    onOpenUpload,
    onOpenNewFolder,
    onOpenShortcuts,
    syncAllAccounts,
    setCurrentTab,
    setThemeMode,
    setViewMode,
  ]);

  // Account switch actions
  const accountActions: PaletteAction[] = useMemo(() => {
    const list: PaletteAction[] = [
      {
        id: 'acc-all',
        category: 'Accounts',
        title: 'All Drive accounts',
        subtitle: `Combined view across ${accounts.length} connected accounts`,
        icon: <Cloud className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />,
        action: () => {
          onClose();
          setActiveAccountId('ALL');
          setCurrentTab('files');
          toast.success('Switched scope to all Drive accounts');
        },
      },
    ];

    accounts.forEach((acc) => {
      const p = PROVIDERS[acc.provider];
      list.push({
        id: `acc-${acc.localId}`,
        category: 'Accounts',
        title: acc.badgeLabel,
        subtitle: `${p?.name || 'Cloud'} — ${acc.displayEmail}`,
        icon: (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: acc.color }}
          />
        ),
        action: () => {
          onClose();
          setActiveAccountId(acc.localId);
          setCurrentTab('files');
          toast.success(`Switched active account to ${acc.badgeLabel}`);
        },
      });
    });

    return list;
  }, [accounts, onClose, setActiveAccountId, setCurrentTab]);

  // Filtered files matching query
  const matchingFiles = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return files
      .filter((file) => {
        if (file.isTrashed) return false;
        return (
          file.name.toLowerCase().includes(q) ||
          file.mimeType.toLowerCase().includes(q) ||
          (file.previewText && file.previewText.toLowerCase().includes(q))
        );
      })
      .slice(0, 8);
  }, [files, query]);

  // Filtered actions matching query
  const filteredActions = useMemo(() => {
    const all = [...systemActions, ...accountActions];
    if (!query.trim()) {
      return all;
    }
    const q = query.toLowerCase();
    return all.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.subtitle && a.subtitle.toLowerCase().includes(q)) ||
        a.category.toLowerCase().includes(q)
    );
  }, [systemActions, accountActions, query]);

  // Combined selectable items list
  interface ItemDescriptor {
    type: 'file' | 'action';
    data: CloudFile | PaletteAction;
  }

  const combinedItems: ItemDescriptor[] = useMemo(() => {
    const list: ItemDescriptor[] = [];
    matchingFiles.forEach((f) => list.push({ type: 'file', data: f }));
    filteredActions.forEach((a) => list.push({ type: 'action', data: a }));
    return list;
  }, [matchingFiles, filteredActions]);

  // Clamp selected index
  useEffect(() => {
    setSelectedIndex((prev) => {
      if (combinedItems.length === 0) return 0;
      if (prev >= combinedItems.length) return combinedItems.length - 1;
      return prev;
    });
  }, [combinedItems.length]);

  // Keyboard navigation within list
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, combinedItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev === 0 ? combinedItems.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = combinedItems[selectedIndex];
      if (!current) return;
      if (current.type === 'action') {
        (current.data as PaletteAction).action();
      } else {
        const file = current.data as CloudFile;
        onClose();
        if (file.isFolder) {
          navigateToFolder(file.ref.fileId);
          setCurrentTab('files');
        } else {
          setInspectedFile(file);
        }
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[#0B101B]/45 dark:bg-[#060913]/75 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFFFF] dark:bg-[#121928] rounded-xl shadow-[0_24px_48px_rgba(11,16,27,0.2)] dark:shadow-[0_24px_48px_rgba(6,10,20,0.6)] border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-[#ECEEF4] dark:border-[#222C42] gap-3">
          <Search className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search files, accounts, or commands..."
            className="flex-1 bg-transparent text-sm text-[#16181D] dark:text-[#EEF0F4] placeholder:text-[#8E95A2] dark:placeholder:text-[#7D879C] outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          ) : (
            <kbd className="text-[12px] font-mono px-2 py-0.5 rounded border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB]">
              esc
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-4">
          {combinedItems.length === 0 ? (
            <div className="py-12 text-center text-[#5A606D] dark:text-[#9DA7BB]">
              <Command className="w-7 h-7 stroke-[1.5] mx-auto mb-2.5 text-[#8E95A2] dark:text-[#7D879C]" />
              <p className="font-display text-sm font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                No commands or files match "{query}"
              </p>
              <p className="text-xs text-[#5A606D] dark:text-[#9DA7BB] mt-1">
                Try searching by file name, Gmail account, or an action like upload or theme.
              </p>
            </div>
          ) : (
            <>
              {/* Files section */}
              {matchingFiles.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                    Files ({matchingFiles.length})
                  </div>
                  <div className="space-y-0.5">
                    {matchingFiles.map((file, idx) => {
                      const isSelected = selectedIndex === idx;
                      const meta = getFileTypeDetails(
                        file.mimeType,
                        file.name,
                        file.isFolder
                      );
                      const acc = accounts.find((a) => a.localId === file.ref.accountId);

                      return (
                        <div
                          key={cacheKey(file.ref)}
                          onClick={() => {
                            onClose();
                            if (file.isFolder) {
                              navigateToFolder(file.ref.fileId);
                              setCurrentTab('files');
                            } else {
                              setInspectedFile(file);
                            }
                          }}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer text-[13px] transition-colors ${
                            isSelected
                              ? 'bg-[#1E4DD8] dark:bg-[#5B8DEF] text-[#FFFFFF] dark:text-[#0B101B]'
                              : 'hover:bg-[#F5F6FA] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#FFFFFF]/15 dark:bg-[#0B101B]/15 text-[#FFFFFF] dark:text-[#0B101B]'
                                  : 'bg-[#F5F6FA] dark:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB]'
                              }`}
                            >
                              {file.isFolder ? (
                                <Folder className="w-4 h-4 stroke-[1.5]" />
                              ) : file.mimeType.startsWith('image/') ? (
                                <ImageIcon className="w-4 h-4 stroke-[1.5]" />
                              ) : file.mimeType.startsWith('video/') ? (
                                <Video className="w-4 h-4 stroke-[1.5]" />
                              ) : (
                                <FileText className="w-4 h-4 stroke-[1.5]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium truncate">{file.name}</p>
                              <div
                                className={`flex items-center gap-2 text-[12px] truncate ${
                                  isSelected
                                    ? 'text-[#DBEAFE] dark:text-[#121928]'
                                    : 'text-[#5A606D] dark:text-[#9DA7BB]'
                                }`}
                              >
                                <span>{acc?.badgeLabel || 'Drive'}</span>
                                <span>{meta.label}</span>
                                {!file.isFolder && (
                                  <span className="font-mono tabular-nums">
                                    {humanReadableBytes(file.sizeBytes)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 ml-3">
                            <span
                              className={`text-[12px] font-mono tabular-nums ${
                                isSelected
                                  ? 'text-[#DBEAFE] dark:text-[#121928]'
                                  : 'text-[#5A606D] dark:text-[#9DA7BB]'
                              }`}
                            >
                              {formatDate(file.modifiedTimeMillis)}
                            </span>
                            <ArrowRight
                              className={`w-3.5 h-3.5 stroke-[1.5] ${
                                isSelected
                                  ? 'text-[#FFFFFF] dark:text-[#0B101B]'
                                  : 'text-[#8E95A2] dark:text-[#7D879C]'
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Commands & Actions sections */}
              {['Actions', 'Navigation', 'Accounts', 'System'].map((cat) => {
                const catActions = filteredActions.filter((a) => a.category === cat);
                if (catActions.length === 0) return null;

                return (
                  <div key={cat}>
                    <div className="px-3 py-1.5 text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                      {cat}
                    </div>
                    <div className="space-y-0.5">
                      {catActions.map((act) => {
                        const globalIndex = combinedItems.findIndex(
                          (item) => item.type === 'action' && item.data === act
                        );
                        const isSelected = selectedIndex === globalIndex;

                        return (
                          <div
                            key={act.id}
                            onClick={() => act.action()}
                            onMouseEnter={() => setSelectedIndex(globalIndex)}
                            className={`flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer text-[13px] transition-colors ${
                              isSelected
                                ? 'bg-[#1E4DD8] dark:bg-[#5B8DEF] text-[#FFFFFF] dark:text-[#0B101B]'
                                : 'hover:bg-[#F5F6FA] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#FFFFFF]/15 dark:bg-[#0B101B]/15'
                                    : 'bg-[#F5F6FA] dark:bg-[#0B101B]'
                                }`}
                              >
                                {act.icon}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium truncate">{act.title}</p>
                                {act.subtitle && (
                                  <p
                                    className={`text-[12px] truncate ${
                                      isSelected
                                        ? 'text-[#DBEAFE] dark:text-[#121928]'
                                        : 'text-[#5A606D] dark:text-[#9DA7BB]'
                                    }`}
                                  >
                                    {act.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>

                            {act.shortcut && (
                              <kbd
                                className={`text-[12px] font-mono px-2 py-0.5 rounded border ${
                                  isSelected
                                    ? 'border-[#FFFFFF]/25 dark:border-[#0B101B]/25 bg-[#FFFFFF]/10 dark:bg-[#0B101B]/10 text-[#FFFFFF] dark:text-[#0B101B]'
                                    : 'border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB]'
                                }`}
                              >
                                {act.shortcut}
                              </kbd>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 bg-[#F5F6FA] dark:bg-[#0B101B] border-t border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] font-mono text-[12px]">
                ↑↓
              </kbd>
              <span>navigate</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] font-mono text-[12px]">
                ↵
              </kbd>
              <span>select</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] font-mono text-[12px]">
                esc
              </kbd>
              <span>dismiss</span>
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-[12px]">
            <span>Theme</span>
            <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] capitalize">
              {themeMode}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
