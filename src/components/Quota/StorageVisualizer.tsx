import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  PieChart as PieChartIcon,
  BarChart3,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Archive,
  Layers,
  HardDrive,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { humanReadableBytes } from '../../utils/formatters';

const OTHER_ICON = Layers;

export const StorageVisualizer: React.FC = () => {
  const { accounts, quotas, files } = useFileManager();
  const [activeChartTab, setActiveChartTab] = useState<'both' | 'accounts' | 'types'>('both');

  // 1. Per-Gmail Google Drive Breakdown (Used vs Free GB per linked Gmail account)
  const accountData = useMemo(() => {
    return accounts.map((acc) => {
      const quota = quotas[acc.localId];
      const usedBytes = quota?.usedBytes || 0;
      const limitBytes = quota?.limitBytes || 0;
      const freeBytes = Math.max(0, limitBytes - usedBytes);

      return {
        accountId: acc.localId,
        name: acc.badgeLabel || acc.displayEmail.split('@')[0],
        fullName: `${acc.badgeLabel} (${acc.displayEmail})`,
        usedGB: +(usedBytes / 1024 ** 3).toFixed(2),
        freeGB: +(freeBytes / 1024 ** 3).toFixed(2),
        usedBytes,
        limitBytes,
        color: acc.color || '#2563EB',
        state: acc.state,
      };
    });
  }, [accounts, quotas]);

  // Aggregate across currently connected accounts only
  const totalUsedBytes = useMemo(
    () => accounts.reduce((sum, acc) => sum + (quotas[acc.localId]?.usedBytes || 0), 0),
    [accounts, quotas]
  );
  const totalLimitBytes = useMemo(
    () => accounts.reduce((sum, acc) => sum + (quotas[acc.localId]?.limitBytes || 0), 0),
    [accounts, quotas]
  );
  const totalFreeBytes = Math.max(0, totalLimitBytes - totalUsedBytes);
  const overallUsedPct =
    totalLimitBytes > 0 ? Math.round((totalUsedBytes / totalLimitBytes) * 100) : 0;

  // 2. File Type Storage Distribution (real bytes, 0 when unknown rather than fabricated 1MB)
  const fileTypeData = useMemo(() => {
    let docsBytes = 0;
    let imagesBytes = 0;
    let videosBytes = 0;
    let audioBytes = 0;
    let codeArchiveBytes = 0;
    let otherBytes = 0;

    let docsCount = 0;
    let imagesCount = 0;
    let videosCount = 0;
    let audioCount = 0;
    let codeArchiveCount = 0;
    let otherCount = 0;

    files.forEach((file) => {
      if (file.isFolder || file.isTrashed) return;
      const size = file.sizeBytes || 0;
      const mime = (file.mimeType || '').toLowerCase();
      const name = (file.name || '').toLowerCase();

      if (
        mime.includes('pdf') ||
        mime.includes('document') ||
        mime.includes('sheet') ||
        mime.includes('presentation') ||
        mime.includes('text/') ||
        name.endsWith('.pdf') ||
        name.endsWith('.docx') ||
        name.endsWith('.xlsx')
      ) {
        docsBytes += size;
        docsCount++;
      } else if (
        mime.startsWith('image/') ||
        name.endsWith('.png') ||
        name.endsWith('.jpg') ||
        name.endsWith('.jpeg') ||
        name.endsWith('.webp')
      ) {
        imagesBytes += size;
        imagesCount++;
      } else if (
        mime.startsWith('video/') ||
        name.endsWith('.mp4') ||
        name.endsWith('.mov') ||
        name.endsWith('.mkv')
      ) {
        videosBytes += size;
        videosCount++;
      } else if (
        mime.startsWith('audio/') ||
        mime.includes('audio') ||
        name.endsWith('.mp3') ||
        name.endsWith('.wav') ||
        name.endsWith('.m4a')
      ) {
        audioBytes += size;
        audioCount++;
      } else if (
        mime.includes('zip') ||
        mime.includes('tar') ||
        mime.includes('json') ||
        mime.includes('javascript') ||
        mime.includes('typescript') ||
        name.endsWith('.zip') ||
        name.endsWith('.ts')
      ) {
        codeArchiveBytes += size;
        codeArchiveCount++;
      } else {
        otherBytes += size;
        otherCount++;
      }
    });

    return [
      {
        name: 'Videos & Media',
        bytes: videosBytes,
        count: videosCount,
        color: '#1E4DD8',
        icon: Video,
      },
      {
        name: 'Photos & Images',
        bytes: imagesBytes,
        count: imagesCount,
        color: '#0E7C7B',
        icon: ImageIcon,
      },
      {
        name: 'Documents & PDFs',
        bytes: docsBytes,
        count: docsCount,
        color: '#5B8DEF',
        icon: FileText,
      },
      {
        name: 'Audio & Music',
        bytes: audioBytes,
        count: audioCount,
        color: '#B7791F',
        icon: Music,
      },
      {
        name: 'Code & Archives',
        bytes: codeArchiveBytes,
        count: codeArchiveCount,
        color: '#64748B',
        icon: Archive,
      },
      {
        name: 'Other Files',
        bytes: otherBytes,
        count: otherCount,
        color: '#94A3B8',
        icon: OTHER_ICON,
      },
    ].filter((item) => item.bytes > 0);
  }, [files]);

  const CustomAccountTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#0B101B] text-[#EEF0F4] p-3 rounded-lg shadow-[0_12px_28px_rgba(6,10,20,0.45)] text-[12px] space-y-1.5 border border-[#222C42]">
          <p className="font-medium flex items-center gap-1.5 text-[#EEF0F4]">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color }} />
            <span>{data.fullName}</span>
          </p>
          <div className="space-y-0.5 text-[#9DA7BB] font-mono text-[12px] tabular-nums">
            <p>
              Used: <span className="text-[#EEF0F4] font-medium">{humanReadableBytes(data.usedBytes)}</span> ({data.usedGB} GB)
            </p>
            <p>
              Free:{' '}
              <span className="text-[#2DD4BF] font-medium">
                {humanReadableBytes(Math.max(0, data.limitBytes - data.usedBytes))}
              </span>
            </p>
            <p>
              Quota: <span className="text-[#EEF0F4] font-medium">{humanReadableBytes(data.limitBytes)}</span>
            </p>
          </div>
          <p className="text-[12px] text-[#7D879C] pt-1 border-t border-[#222C42]">
            Status: {data.state}
          </p>
        </div>
      );
    }
    return null;
  };

  const CustomTypeTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const totalFileBytes = fileTypeData.reduce((acc, d) => acc + d.bytes, 0);
      const pct = totalFileBytes > 0 ? Math.round((data.bytes / totalFileBytes) * 100) : 0;

      return (
        <div className="bg-[#0B101B] text-[#EEF0F4] p-3 rounded-lg shadow-[0_12px_28px_rgba(6,10,20,0.45)] text-[12px] space-y-1.5 border border-[#222C42]">
          <p className="font-medium flex items-center gap-1.5 text-[#EEF0F4]">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color }} />
            <span>{data.name}</span>
          </p>
          <div className="space-y-0.5 text-[#9DA7BB] font-mono text-[12px] tabular-nums">
            <p>
              Volume: <span className="text-[#EEF0F4] font-medium">{humanReadableBytes(data.bytes)}</span> ({pct}%)
            </p>
            <p>
              Items: <span className="text-[#5B8DEF] font-medium">{data.count} files</span>
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-6">
      {/* Header & Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#ECEEF4] dark:border-[#222C42]">
        <div>
          <h3 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4 stroke-[1.75] text-[#1E4DD8] dark:text-[#5B8DEF]" />
            <span>Drive storage analytics</span>
          </h3>
          <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5">
            Per-Gmail Google Drive quota telemetry and format distribution
          </p>
        </div>

        <div className="flex items-center bg-[#F5F6FA] dark:bg-[#0B101B] p-1 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] text-[12px]">
          <button
            type="button"
            onClick={() => setActiveChartTab('both')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              activeChartTab === 'both'
                ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveChartTab('accounts')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              activeChartTab === 'accounts'
                ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
            }`}
          >
            Gmail accounts
          </button>
          <button
            type="button"
            onClick={() => setActiveChartTab('types')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              activeChartTab === 'types'
                ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
            }`}
          >
            File formats
          </button>
        </div>
      </div>

      {/* Aggregate KPI Ledger Strip (No boxed cards) */}
      <div className="rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#DCE0EC] dark:divide-[#222C42]">
        <div className="p-4 space-y-1">
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] block">
            Used across Drives
          </span>
          <p className="font-display text-[22px] font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
            {humanReadableBytes(totalUsedBytes)}
          </p>
          <span className="text-[12px] text-[#1E4DD8] dark:text-[#5B8DEF] font-medium tabular-nums">
            {overallUsedPct}% of reported capacity
          </span>
        </div>

        <div className="p-4 space-y-1">
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] block">
            Remaining free space
          </span>
          <p className="font-display text-[22px] font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
            {humanReadableBytes(totalFreeBytes)}
          </p>
          <span className="text-[12px] text-[#0E7C7B] dark:text-[#2DD4BF]">
            Across {accounts.length} Gmail {accounts.length === 1 ? 'Drive' : 'Drives'}
          </span>
        </div>

        <div className="p-4 space-y-1">
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] block">
            Reported Google quotas
          </span>
          <p className="font-display text-[22px] font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
            {humanReadableBytes(totalLimitBytes)}
          </p>
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
            Metered independently by Google
          </span>
        </div>

        <div className="p-4 space-y-1">
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] block">
            Indexed Drive files
          </span>
          <p className="font-display text-[22px] font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
            {files.filter((f) => !f.isTrashed && !f.isFolder).length}
          </p>
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
            Synchronized metadata items
          </span>
        </div>
      </div>

      {/* Charts */}
      <div
        className={`grid gap-6 ${
          activeChartTab === 'both' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {(activeChartTab === 'both' || activeChartTab === 'accounts') && (
          <div className="space-y-3 p-4 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B]">
            <div className="flex items-center justify-between">
              <h4 className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-2">
                <HardDrive className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
                <span>Usage by Gmail Drive account (GB)</span>
              </h4>
              <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">Used vs available</span>
            </div>

            {accountData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
                Connect one or more Gmail Drive accounts to visualize quota usage.
              </div>
            ) : (
              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accountData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#8E95A2" strokeOpacity={0.16} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: '#5A606D' }}
                      axisLine={{ stroke: '#8E95A2', strokeOpacity: 0.25 }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#5A606D' }}
                      axisLine={false}
                      tickLine={false}
                      unit=" GB"
                    />
                    <Tooltip content={<CustomAccountTooltip />} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
                    />
                    <Bar
                      dataKey="usedGB"
                      name="Used (GB)"
                      stackId="quota"
                      fill="#1E4DD8"
                      radius={[0, 0, 4, 4]}
                    >
                      {accountData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="freeGB"
                      name="Free available (GB)"
                      stackId="quota"
                      fill="#CBD5E1"
                      fillOpacity={0.45}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {(activeChartTab === 'both' || activeChartTab === 'types') && (
          <div className="space-y-3 p-4 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B]">
            <div className="flex items-center justify-between">
              <h4 className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF]" />
                <span>File format distribution</span>
              </h4>
              <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">By reported volume</span>
            </div>

            {fileTypeData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
                No sized Drive files indexed yet.
              </div>
            ) : (
              <div className="h-64 sm:h-72 w-full flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="h-full w-full sm:w-1/2">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={fileTypeData}
                        dataKey="bytes"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={76}
                        paddingAngle={2}
                      >
                        {fileTypeData.map((entry, index) => (
                          <Cell key={`type-cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTypeTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="w-full sm:w-1/2 space-y-2 text-[12px] overflow-y-auto max-h-64">
                  {fileTypeData.map((type, idx) => {
                    const totalFileBytes = fileTypeData.reduce((acc, d) => acc + d.bytes, 0);
                    const pct =
                      totalFileBytes > 0 ? Math.round((type.bytes / totalFileBytes) * 100) : 0;

                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: type.color }}
                          />
                          <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate">
                            {type.name}
                          </span>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                          <span>{humanReadableBytes(type.bytes)}</span>
                          <span className="text-[#8E95A2] dark:text-[#7D879C] ml-1.5">({pct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
