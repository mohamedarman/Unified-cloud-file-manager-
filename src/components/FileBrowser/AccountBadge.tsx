import React from 'react';
import { useFileManager } from '../../context/FileManagerContext';
import { LocalAccountId, PROVIDERS } from '../../types';

interface AccountBadgeProps {
  accountId: LocalAccountId;
  showEmail?: boolean;
  size?: 'sm' | 'md';
}

export const AccountBadge: React.FC<AccountBadgeProps> = ({
  accountId,
  showEmail = false,
  size = 'sm',
}) => {
  const { accounts } = useFileManager();
  const account = accounts.find((a) => a.localId === accountId);

  if (!account) return null;

  const provider = PROVIDERS[account.provider];

  return (
    <span
      className={`inline-flex items-center gap-2 shrink-0 text-[#5A606D] dark:text-[#9DA7BB] ${
        size === 'sm' ? 'text-[12px]' : 'text-[13px]'
      }`}
      title={`${provider?.name || 'Google Drive'}: ${account.displayEmail}`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: account.color }}
      />
      <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">
        {account.badgeLabel}
      </span>
      {showEmail && (
        <>
          <span className="text-[#9DA7BB] dark:text-[#52525b]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#5A606D] dark:text-[#9DA7BB] font-normal hidden md:inline truncate max-w-[160px]">
            {account.displayEmail}
          </span>
        </>
      )}
    </span>
  );
};
