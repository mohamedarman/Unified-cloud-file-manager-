import React from 'react';
import { LucideIcon, ArrowRight } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: LucideIcon;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-xl border border-dashed border-[#DCE0EC] dark:border-[#222C42] bg-[#ffffff] dark:bg-[#121928]">
      <div className="w-11 h-11 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] mb-3.5">
        <Icon className="w-5 h-5 stroke-[1.5]" />
      </div>
      <h3 className="text-sm font-medium text-[#16181D] dark:text-[#EEF0F4]">
        {title}
      </h3>
      <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] max-w-sm mt-1 mb-5 leading-relaxed">
        {description}
      </p>

      {(action || secondaryAction) && (
        <div className="flex items-center gap-2">
          {action && (
            <button
              onClick={action.onClick}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] text-[13px] font-medium transition-colors cursor-pointer"
            >
              {action.icon ? (
                <action.icon className="w-3.5 h-3.5 stroke-[1.5]" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5 stroke-[1.5]" />
              )}
              <span>{action.label}</span>
            </button>
          )}
          {secondaryAction && (
            <button
              onClick={secondaryAction.onClick}
              className="px-3.5 py-2 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#5A606D] dark:text-[#9DA7BB] text-[13px] font-medium transition-colors cursor-pointer"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
