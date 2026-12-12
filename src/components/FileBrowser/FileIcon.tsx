import React from 'react';
import {
  Folder,
  FileText,
  FileSpreadsheet,
  Presentation,
  Image as ImageIcon,
  Video,
  Music,
  FileCode,
  Archive,
  File,
} from 'lucide-react';

export interface FileTypeMeta {
  category:
    | 'folder'
    | 'document'
    | 'spreadsheet'
    | 'presentation'
    | 'pdf'
    | 'image'
    | 'video'
    | 'audio'
    | 'code'
    | 'archive'
    | 'data'
    | 'generic';
  label: string;
  badgeText: string;
  colorClass: string;
  fillClass: string;
  bgLightClass: string;
  borderClass: string;
  ringClass: string;
  textColorClass: string;
}

const NEUTRAL_META_STYLE = {
  colorClass: 'text-[#5A606D] dark:text-[#9DA7BB]',
  fillClass: '',
  bgLightClass: 'bg-[#ECEEF4] dark:bg-[#182236]',
  borderClass: 'border-[#16181D]/8 dark:border-[#EEF0F4]/8',
  ringClass: 'ring-[#16181D]/10 dark:ring-[#EEF0F4]/10',
  textColorClass: 'text-[#5A606D] dark:text-[#9DA7BB]',
};

export function getFileTypeDetails(
  mimeType: string,
  fileName: string = '',
  isFolder: boolean = false
): FileTypeMeta {
  if (isFolder) {
    return {
      category: 'folder',
      label: 'Folder',
      badgeText: 'DIR',
      colorClass: 'text-[#5A606D] dark:text-[#9DA7BB]',
      fillClass: 'fill-[#16181D]/8 dark:fill-[#EEF0F4]/10',
      bgLightClass: 'bg-[#ECEEF4] dark:bg-[#182236]',
      borderClass: 'border-[#16181D]/8 dark:border-[#EEF0F4]/8',
      ringClass: 'ring-[#16181D]/10 dark:ring-[#EEF0F4]/10',
      textColorClass: 'text-[#16181D] dark:text-[#EEF0F4]',
    };
  }

  const mime = (mimeType || '').toLowerCase();
  const name = (fileName || '').toLowerCase();

  if (mime.includes('pdf') || name.endsWith('.pdf')) {
    return {
      category: 'pdf',
      label: 'PDF Document',
      badgeText: 'PDF',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.includes('spreadsheet') ||
    mime.includes('sheet') ||
    mime.includes('excel') ||
    name.endsWith('.xlsx') ||
    name.endsWith('.xls') ||
    name.endsWith('.csv') ||
    name.endsWith('.tsv')
  ) {
    return {
      category: 'spreadsheet',
      label: 'Spreadsheet',
      badgeText: name.endsWith('.csv') ? 'CSV' : 'XLS',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.includes('presentation') ||
    mime.includes('slides') ||
    mime.includes('powerpoint') ||
    name.endsWith('.pptx') ||
    name.endsWith('.ppt') ||
    name.endsWith('.key')
  ) {
    return {
      category: 'presentation',
      label: 'Presentation',
      badgeText: 'PPT',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.includes('document') ||
    mime.includes('word') ||
    mime.includes('rtf') ||
    name.endsWith('.docx') ||
    name.endsWith('.doc') ||
    name.endsWith('.rtf') ||
    name.endsWith('.odt')
  ) {
    return {
      category: 'document',
      label: 'Document',
      badgeText: 'DOC',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('typescript') ||
    mime.includes('python') ||
    mime.includes('html') ||
    mime.includes('css') ||
    mime.includes('xml') ||
    mime.includes('yaml') ||
    name.endsWith('.js') ||
    name.endsWith('.ts') ||
    name.endsWith('.tsx') ||
    name.endsWith('.jsx') ||
    name.endsWith('.py') ||
    name.endsWith('.json') ||
    name.endsWith('.html') ||
    name.endsWith('.css') ||
    name.endsWith('.sql') ||
    name.endsWith('.sh') ||
    name.endsWith('.yaml') ||
    name.endsWith('.yml')
  ) {
    return {
      category: 'code',
      label: 'Source Code',
      badgeText: name.split('.').pop()?.toUpperCase() || 'CODE',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.startsWith('image/') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.svg') ||
    name.endsWith('.webp') ||
    name.endsWith('.gif')
  ) {
    return {
      category: 'image',
      label: 'Image',
      badgeText: name.split('.').pop()?.toUpperCase() || 'IMG',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.startsWith('video/') ||
    name.endsWith('.mp4') ||
    name.endsWith('.mov') ||
    name.endsWith('.avi') ||
    name.endsWith('.mkv') ||
    name.endsWith('.webm')
  ) {
    return {
      category: 'video',
      label: 'Video',
      badgeText: 'VID',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.startsWith('audio/') ||
    mime.includes('audio') ||
    name.endsWith('.mp3') ||
    name.endsWith('.m4a') ||
    name.endsWith('.wav') ||
    name.endsWith('.aac') ||
    name.endsWith('.flac') ||
    name.endsWith('.ogg')
  ) {
    return {
      category: 'audio',
      label: 'Audio',
      badgeText: 'AUD',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    name.endsWith('.zip') ||
    name.endsWith('.tar') ||
    name.endsWith('.gz') ||
    name.endsWith('.rar') ||
    name.endsWith('.7z')
  ) {
    return {
      category: 'archive',
      label: 'Archive',
      badgeText: 'ZIP',
      ...NEUTRAL_META_STYLE,
    };
  }

  if (mime.includes('text/') || name.endsWith('.txt') || name.endsWith('.md')) {
    return {
      category: 'document',
      label: 'Text File',
      badgeText: name.endsWith('.md') ? 'MD' : 'TXT',
      ...NEUTRAL_META_STYLE,
    };
  }

  return {
    category: 'generic',
    label: 'File',
    badgeText: 'FILE',
    ...NEUTRAL_META_STYLE,
  };
}

interface FileIconProps {
  mimeType: string;
  fileName?: string;
  isFolder: boolean;
  className?: string;
  showBadge?: boolean;
}

export const FileIcon: React.FC<FileIconProps> = ({
  mimeType,
  fileName = '',
  isFolder,
  className = 'w-4 h-4',
  showBadge = false,
}) => {
  const meta = getFileTypeDetails(mimeType, fileName, isFolder);
  const iconCls = `${className} stroke-[1.5] ${meta.colorClass} ${meta.fillClass}`;

  const renderIcon = () => {
    switch (meta.category) {
      case 'folder':
        return <Folder className={iconCls} />;
      case 'pdf':
      case 'document':
        return <FileText className={iconCls} />;
      case 'spreadsheet':
        return <FileSpreadsheet className={iconCls} />;
      case 'presentation':
        return <Presentation className={iconCls} />;
      case 'code':
        return <FileCode className={iconCls} />;
      case 'image':
        return <ImageIcon className={iconCls} />;
      case 'video':
        return <Video className={iconCls} />;
      case 'audio':
        return <Music className={iconCls} />;
      case 'archive':
        return <Archive className={iconCls} />;
      default:
        return <File className={iconCls} />;
    }
  };

  if (!showBadge) {
    return renderIcon();
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      {renderIcon()}
      <span className="text-[12px] font-mono text-[#5A606D] dark:text-[#9DA7BB]">
        {meta.badgeText}
      </span>
    </div>
  );
};
