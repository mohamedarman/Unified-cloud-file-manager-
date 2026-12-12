import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  change?: {
    value: string | number;
    trend: 'UP' | 'DOWN' | 'NEUTRAL';
    period?: string;
  };
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit,
  change,
  subtitle,
  icon,
  badge,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-[#121928] border border-[#16181D]/8 dark:border-[#EEF0F4]/8 rounded-xl p-5 transition-colors duration-150 flex flex-col justify-between ${
        onClick
          ? 'cursor-pointer hover:border-[#16181D]/20 dark:hover:border-[#EEF0F4]/20'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] truncate">
          {title}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {badge}
          {icon && <div className="text-[#5A606D] dark:text-[#9DA7BB]">{icon}</div>}
        </div>
      </div>

      <div className="mb-3">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[28px] font-medium text-[#16181D] dark:text-[#EEF0F4] font-mono tabular-nums">
            {value}
          </span>
          {unit && (
            <span className="text-sm text-[#5A606D] dark:text-[#9DA7BB] font-medium">
              {unit}
            </span>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between text-[12px]">
        {change ? (
          <div className="flex items-center gap-1 font-medium font-mono tabular-nums">
            <span
              className={`inline-flex items-center gap-0.5 ${
                change.trend === 'UP'
                  ? 'text-[#16a34a] dark:text-[#4ade80]'
                  : change.trend === 'DOWN'
                  ? 'text-[#dc2626] dark:text-[#f87171]'
                  : 'text-[#5A606D] dark:text-[#9DA7BB]'
              }`}
            >
              {change.trend === 'UP' ? (
                <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.5]" />
              ) : change.trend === 'DOWN' ? (
                <ArrowDownRight className="w-3.5 h-3.5 stroke-[1.5]" />
              ) : (
                <Minus className="w-3.5 h-3.5 stroke-[1.5]" />
              )}
              {change.trend === 'UP' ? '+' : ''}
              {change.value}
            </span>
            <span className="text-[#5A606D] dark:text-[#9DA7BB] font-sans font-normal">
              {change.period || 'vs last month'}
            </span>
          </div>
        ) : (
          <span className="text-[#5A606D] dark:text-[#9DA7BB]">
            {subtitle || 'Live status'}
          </span>
        )}
      </div>
    </div>
  );
};
