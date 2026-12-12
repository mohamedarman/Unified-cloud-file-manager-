import React from 'react';
import { Loader2 } from 'lucide-react';

export const ViewSuspenseFallback: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F5F6FA] dark:bg-[#0B101B] p-6 space-y-6">
      {/* Top Header Skeleton */}
      <div className="flex items-center justify-between border-b border-[#DCE0EC] dark:border-[#222C42] pb-4">
        <div className="space-y-2">
          <div className="h-6 w-48 bg-[#DCE0EC] dark:bg-[#222C42] rounded-lg" />
          <div className="h-3.5 w-72 bg-[#f0f0f2] dark:bg-[#1f1f24] rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-24 bg-[#DCE0EC] dark:bg-[#222C42] rounded-lg" />
          <div className="h-8 w-28 bg-[#DCE0EC] dark:bg-[#222C42] rounded-lg" />
        </div>
      </div>

      {/* Metric Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="p-4 rounded-xl bg-[#ffffff] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] space-y-3"
          >
            <div className="flex justify-between items-center">
              <div className="h-3 w-20 bg-[#DCE0EC] dark:bg-[#222C42] rounded" />
              <div className="w-7 h-7 rounded-lg bg-[#f0f0f2] dark:bg-[#1f1f24]" />
            </div>
            <div className="h-7 w-28 bg-[#DCE0EC] dark:bg-[#222C42] rounded-lg" />
            <div className="h-2.5 w-36 bg-[#f0f0f2] dark:bg-[#1f1f24] rounded" />
          </div>
        ))}
      </div>

      {/* Main Content Area Skeleton */}
      <div className="flex-1 rounded-xl bg-[#ffffff] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] p-6 flex flex-col items-center justify-center min-h-[300px]">
        <Loader2 className="w-5 h-5 stroke-[1.5] text-[#1E4DD8] animate-spin mb-2" />
        <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] font-mono">Loading workspace...</span>
      </div>
    </div>
  );
};
