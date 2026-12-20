import React, { useState, useMemo } from 'react';
import {
  FileText,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCw,
  Copy,
  Check,
  Search,
  Table as TableIcon,
  FileCode,
  Volume2,
} from 'lucide-react';
import { CloudFile } from '../../types';
import { getFileTypeDetails } from './FileIcon';
import { humanReadableBytes } from '../../utils/formatters';
import { DriveImage } from '../common/DriveImage';
import { DriveVideoPlayer } from '../common/DriveVideoPlayer';

interface FilePreviewPaneProps {
  file: CloudFile;
}

export const FilePreviewPane: React.FC<FilePreviewPaneProps> = ({ file }) => {
  const meta = getFileTypeDetails(file.mimeType, file.name, file.isFolder);

  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [textSearch, setTextSearch] = useState<string>('');

  const realTextContent = useMemo(() => {
    if (typeof file.previewText === 'string' && file.previewText.trim().length > 0) {
      return file.previewText;
    }
    return null;
  }, [file.previewText]);

  const parsedCsvRows = useMemo(() => {
    if (!realTextContent) return null;
    const lines = realTextContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length === 0) return null;
    return lines.slice(0, 100).map((line) => line.split(','));
  }, [realTextContent]);

  const textLines = useMemo(() => {
    return realTextContent ? realTextContent.split('\n') : [];
  }, [realTextContent]);

  const filteredLines = useMemo(() => {
    if (!textSearch.trim()) return textLines;
    const term = textSearch.toLowerCase();
    return textLines.filter((line) => line.toLowerCase().includes(term));
  }, [textLines, textSearch]);

  const handleCopyText = (content: string) => {
    void navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isVideo = meta.category === 'video' || file.mimeType.startsWith('video/');
  const isAudio = meta.category === 'audio' || file.mimeType.startsWith('audio/');
  const isPdf = meta.category === 'pdf';
  const isSpreadsheet = meta.category === 'spreadsheet';
  const isImage =
    !isVideo &&
    !isAudio &&
    (meta.category === 'image' ||
      file.mimeType.startsWith('image/') ||
      Boolean(file.thumbnailLink));
  const isTextOrCode =
    meta.category === 'document' ||
    meta.category === 'code' ||
    meta.category === 'data' ||
    file.mimeType.includes('text') ||
    file.mimeType.includes('json');

  const hasRealPreviewData =
    isImage ||
    isVideo ||
    (isAudio && Boolean(file.contentDataUrl)) ||
    (isPdf && Boolean(file.contentDataUrl)) ||
    (isSpreadsheet && Boolean(parsedCsvRows)) ||
    (isTextOrCode && Boolean(realTextContent));

  return (
    <div
      className={`rounded-xl border border-[#16181D]/10 dark:border-[#EEF0F4]/10 bg-[#F5F6FA] dark:bg-[#121928] overflow-hidden transition-colors duration-150 flex flex-col ${
        isExpanded ? 'fixed inset-4 z-50 bg-white dark:bg-[#121928] shadow-2xl border-[#16181D]/20 dark:border-[#EEF0F4]/20' : 'w-full'
      }`}
    >
      {/* Top Preview Control Bar */}
      <div className="bg-[#ECEEF4] dark:bg-[#182236] border-b border-[#16181D]/8 dark:border-[#EEF0F4]/8 px-3 py-2 flex items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-medium text-[#5A606D] dark:text-[#9DA7BB]">
            {meta.badgeText}
          </span>
          <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate">
            {meta.label} preview
          </span>
          <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] hidden sm:inline">
            {hasRealPreviewData ? '· Cached copy' : '· Metadata only'}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1">
          {isImage && (
            <>
              <div className="flex items-center gap-0.5 bg-[#ffffff] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-md p-0.5 text-[#5A606D] dark:text-[#9DA7BB]">
                <button
                  onClick={() => setZoom((z) => Math.max(50, z - 25))}
                  className="p-1 hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded cursor-pointer"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5 stroke-[1.5]" />
                </button>
                <span className="px-1.5 text-[12px] font-mono tabular-nums text-[#16181D] dark:text-[#EEF0F4] font-medium">
                  {zoom}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(200, z + 25))}
                  className="p-1 hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded cursor-pointer"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5 stroke-[1.5]" />
                </button>
              </div>
              <button
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="p-1.5 bg-[#ffffff] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] border border-[#DCE0EC] dark:border-[#222C42] rounded-md text-[#5A606D] dark:text-[#9DA7BB] cursor-pointer"
                title="Rotate 90°"
              >
                <RotateCw className="w-3.5 h-3.5 stroke-[1.5]" />
              </button>
            </>
          )}

          {realTextContent && (
            <button
              onClick={() => handleCopyText(realTextContent)}
              className="flex items-center gap-1 px-2 py-1 bg-[#ffffff] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] border border-[#DCE0EC] dark:border-[#222C42] rounded-md text-[#5A606D] dark:text-[#9DA7BB] font-medium transition-colors cursor-pointer"
              title="Copy content"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[1.5] text-[#16a34a]" />
                  <span className="text-[#16a34a] text-[12px]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span className="text-[12px] hidden sm:inline">Copy</span>
                </>
              )}
            </button>
          )}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 bg-[#ffffff] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] border border-[#DCE0EC] dark:border-[#222C42] rounded-md text-[#5A606D] dark:text-[#9DA7BB] cursor-pointer"
            title={isExpanded ? 'Minimize preview' : 'Expand preview'}
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5 stroke-[1.5]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 stroke-[1.5]" />
            )}
          </button>
        </div>
      </div>

      {/* Main Preview Viewport */}
      <div
        className={`relative overflow-auto flex items-center justify-center p-3 sm:p-4 bg-[#ECEEF4]/60 dark:bg-[#0B101B] ${
          isExpanded ? 'flex-1 min-h-[500px]' : 'h-72 sm:h-80'
        }`}
      >
        {/* 1. REAL IMAGE PREVIEW */}
        {isImage && (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <DriveImage
              file={file}
              alt={file.name}
              preferFullRes
              loading="eager"
              style={{
                transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                transition: 'transform 0.15s ease-out',
              }}
              className="max-h-full max-w-full object-contain rounded-lg"
              fallback={
                <div className="text-center p-6 space-y-2">
                  <div className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center border border-[#DCE0EC] dark:border-[#222C42] bg-[#ffffff] dark:bg-[#121928]">
                    <FileText className="w-6 h-6 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                  </div>
                  <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] max-w-xs mx-auto leading-relaxed">
                    Image preview unavailable. Reconnect this Gmail Drive or download the file to inspect it.
                  </p>
                </div>
              }
            />
          </div>
        )}

        {/* 2. REAL PDF DATA PREVIEW */}
        {isPdf && file.contentDataUrl && (
          <iframe
            src={file.contentDataUrl}
            title={file.name}
            className="w-full h-full rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-white"
          />
        )}

        {/* 3. REAL SPREADSHEET / CSV PREVIEW */}
        {isSpreadsheet && parsedCsvRows && (
          <div className="w-full h-full flex flex-col bg-[#ffffff] dark:bg-[#121928] rounded-lg border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden">
            <div className="p-2.5 bg-[#F5F6FA] dark:bg-[#0B101B] border-b border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between text-[12px]">
              <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-1.5">
                <TableIcon className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                <span>CSV preview</span>
              </span>
              <span className="text-[12px] font-mono tabular-nums text-[#5A606D] dark:text-[#9DA7BB]">
                {parsedCsvRows.length} rows
              </span>
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#F5F6FA] dark:bg-[#0B101B] border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] font-mono">
                    <th className="p-2 border-r border-[#DCE0EC] dark:border-[#222C42] w-8 text-center">#</th>
                    {parsedCsvRows[0].map((header, hIdx) => (
                      <th key={hIdx} className="p-2 border-r border-[#DCE0EC] dark:border-[#222C42]">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE0EC] dark:divide-[#222C42] font-mono text-[12px]">
                  {parsedCsvRows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="p-2 text-center text-[#5A606D] dark:text-[#9DA7BB] bg-[#F5F6FA] dark:bg-[#0B101B]">
                        {rIdx + 1}
                      </td>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-2 text-[#16181D] dark:text-[#EEF0F4]">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. REAL CODE & TEXT DOCUMENT PREVIEW */}
        {isTextOrCode && !isPdf && !isSpreadsheet && realTextContent && (
          <div className="w-full h-full flex flex-col bg-[#0B101B] rounded-lg overflow-hidden border border-[#222C42] text-[#EEF0F4]">
            <div className="bg-[#0B101B] px-3 py-2 border-b border-[#222C42] flex items-center justify-between text-[12px]">
              <div className="flex items-center gap-2">
                <FileCode className="w-3.5 h-3.5 stroke-[1.5] text-[#9DA7BB]" />
                <span className="font-mono text-[12px] text-[#EEF0F4]">{file.name}</span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 stroke-[1.5] text-[#9DA7BB] absolute left-2 pointer-events-none" />
                  <input
                    type="text"
                    value={textSearch}
                    onChange={(e) => setTextSearch(e.target.value)}
                    placeholder="Find in file..."
                    className="pl-7 pr-2 py-0.5 bg-[#0B101B] border border-[#222C42] rounded-md text-[12px] text-[#EEF0F4] outline-none focus:border-[#1E4DD8] w-28 sm:w-36"
                  />
                </div>
                <span className="text-[12px] font-mono tabular-nums text-[#9DA7BB] hidden sm:inline">
                  {textLines.length} lines
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3 font-mono text-[12px] leading-relaxed select-text space-y-0.5">
              {filteredLines.map((line, idx) => (
                <div key={idx} className="flex items-start gap-3 hover:bg-[#1f1f24] px-1 rounded">
                  <span className="text-[#66666d] w-6 text-right shrink-0 select-none text-[12px]">
                    {idx + 1}
                  </span>
                  <span className="text-[#EEF0F4] break-all whitespace-pre-wrap">
                    {line || ' '}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. REAL AUDIO PREVIEW */}
        {isAudio && file.contentDataUrl && (
          <div className="w-full max-w-md bg-[#ffffff] dark:bg-[#121928] p-5 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#16181D] dark:bg-[#EEF0F4] text-[#ffffff] dark:text-[#16181D] flex items-center justify-center">
                <Volume2 className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div className="min-w-0">
                <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm truncate">
                  {file.name}
                </h4>
                <p className="text-[12px] font-mono tabular-nums text-[#5A606D] dark:text-[#9DA7BB]">
                  {humanReadableBytes(file.sizeBytes)}
                </p>
              </div>
            </div>
            <audio controls src={file.contentDataUrl} className="w-full" />
          </div>
        )}

        {/* 6. REAL VIDEO PREVIEW */}
        {isVideo && (
          <div className="w-full h-full flex items-center justify-center">
            <DriveVideoPlayer file={file} compact />
          </div>
        )}

        {/* HONEST UNAVAILABLE STATE WHEN BYTES ARE NOT CACHED LOCALLY */}
        {!hasRealPreviewData && (
          <div className="text-center p-6 space-y-2">
            <div className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center border border-[#DCE0EC] dark:border-[#222C42] bg-[#ffffff] dark:bg-[#121928]">
              <FileText className="w-6 h-6 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
            </div>
            <p className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">{file.name}</p>
            <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] max-w-xs mx-auto leading-relaxed">
              Live preview content is not cached locally. Download the file or pin it offline from the account to inspect its contents.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
