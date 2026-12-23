import React from 'react';
import { useFileManager } from '../../context/FileManagerContext';
import { LocalAccountId, PROVIDERS } from '../../types';

interface AccountBadgeProps {
  accountId: LocalAccountId;
  showEmail?: boolean;
  size?: 'sm' | 'md';
  tone?: 'auto' | 'light';
}

export const AccountBadge: React.FC<AccountBadgeProps> = ({
  accountId,
  showEmail = false,
  size = 'sm',
  tone = 'auto',
}) => {
  const { accounts } = useFileManager();
  const account = accounts.find((a) => a.localId === accountId);

  if (!account) return null;

  const provider = PROVIDERS[account.provider];
  const isLightOverlay = tone === 'light';

  return (
    <span
      className={`inline-flex items-center gap-2 shrink-0 ${
        isLightOverlay ? 'text-white/75' : 'text-[#5A606D] dark:text-[#9DA7BB]'
      } ${
        size === 'sm' ? 'text-[12px]' : 'text-[13px]'
      }`}
      title={`${provider?.name || 'Google Drive'}: ${account.displayEmail}`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: account.color }}
      />
      <span
        className={`font-medium ${
          isLightOverlay ? 'text-white' : 'text-[#16181D] dark:text-[#EEF0F4]'
        }`}
      >
        {account.badgeLabel}
      </span>
      {showEmail && (
        <>
          <span
            className={isLightOverlay ? 'text-white/40' : 'text-[#9DA7BB] dark:text-[#52525b]'}
            aria-hidden="true"
          >
            ·
          </span>
          <span
            className={`font-normal hidden md:inline truncate max-w-[160px] ${
              isLightOverlay ? 'text-white/75' : 'text-[#5A606D] dark:text-[#9DA7BB]'
            }`}
          >
            {account.displayEmail}
          </span>
        </>
      )}
    </span>
  );
};
