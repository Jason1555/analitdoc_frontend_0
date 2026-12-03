import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { RecognizedFileInfo } from '@/api/types';
import { Button } from '@/components/ui';
import { ru } from '@/i18n/ru';

export interface ScanPreviewViewerProps {
  files: File[];
  recognizedFiles?: RecognizedFileInfo[];
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const WHEEL_STEP = 0.25;
const NO_OFFSET = { x: 0, y: 0 };

interface View {
  zoom: number;
  offset: { x: number; y: number };
}

function applyZoom(view: View, delta: number): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((view.zoom + delta).toFixed(2))));
  return { zoom, offset: zoom === MIN_ZOOM ? NO_OFFSET : view.offset };
}

export function ScanPreviewViewer({ files, recognizedFiles = [] }: ScanPreviewViewerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [view, setView] = useState<View>({ zoom: MIN_ZOOM, offset: NO_OFFSET });
  const { zoom, offset } = view;
  const setOffset = (next: View['offset']) => setView((v) => ({ ...v, offset: next }));
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);

  const safeIndex = activeIndex < files.length ? activeIndex : 0;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const hasFiles = files.length > 0;

  // Колесо масштабирует скан и не прокручивает страницу. React вешает onWheel как passive,
  // из-за чего preventDefault() в нём не работает, поэтому слушатель добавляется напрямую.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setView((v) => applyZoom(v, e.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP));
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [hasFiles]);

  const objectUrls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);

  useEffect(() => {
    return () => {
      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [objectUrls]);

  const resetView = () => setView({ zoom: MIN_ZOOM, offset: NO_OFFSET });

  const handleSelectTab = (idx: number) => {
    setActiveIndex(idx);
    resetView();
  };

  const activeFile = files[safeIndex];
  const activeUrl = objectUrls[safeIndex];
  const activeMeta = recognizedFiles.find((f) => f.index === safeIndex);

  if (!activeFile || !activeUrl) {
    return null;
  }

  const sideLabel =
    activeMeta?.side && activeMeta.side in ru.documents.review.sideLabels
      ? ru.documents.review.sideLabels[activeMeta.side]
      : null;

  return (
    <div className="flex flex-col rounded-md border border-ink/20 bg-bg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 px-4 py-2.5 bg-surface">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-ink">{ru.documents.review.scansTitle}</span>
          {files.length > 1 ? (
            <div className="flex items-center gap-1 rounded border border-ink/20 bg-bg p-0.5">
              {files.map((file, idx) => (
                <button
                  key={`${file.name}-${idx}`}
                  type="button"
                  onClick={() => handleSelectTab(idx)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    idx === safeIndex ? 'bg-accent text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {ru.documents.review.fileInfoPrefix} {idx + 1}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => setView((v) => applyZoom(v, -ZOOM_STEP))}
            aria-label={ru.documents.review.zoomOut}
            icon={<ZoomOut className="h-3.5 w-3.5" />}
          />
          <span className="w-12 text-center font-mono text-xs text-ink tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => setView((v) => applyZoom(v, ZOOM_STEP))}
            aria-label={ru.documents.review.zoomIn}
            icon={<ZoomIn className="h-3.5 w-3.5" />}
          />
          <Button
            variant="ghost"
            size="sm"
            disabled={zoom === 1 && offset.x === 0 && offset.y === 0}
            onClick={resetView}
            aria-label={ru.documents.review.resetZoom}
            icon={<RotateCcw className="h-3.5 w-3.5" />}
          />
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`relative h-[480px] lg:h-[620px] w-full overflow-hidden overscroll-contain bg-surface select-none flex items-center justify-center ${
          zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
        onPointerDown={(e) => {
          if (zoom <= 1) return;
          setDragging(true);
          dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            origX: offset.x,
            origY: offset.y,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragging || !dragStartRef.current) return;
          setOffset({
            x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
            y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
          });
        }}
        onPointerUp={() => {
          setDragging(false);
          dragStartRef.current = null;
        }}
        onPointerCancel={() => {
          setDragging(false);
          dragStartRef.current = null;
        }}
      >
        <img
          src={activeUrl}
          alt={activeFile.name}
          draggable={false}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
          }}
          className="max-h-full max-w-full object-contain transition-transform duration-75"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/15 px-4 py-2 text-xs text-muted">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-medium text-ink">{activeFile.name}</span>
          {sideLabel ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{sideLabel}</span>
            </>
          ) : null}
          {activeMeta ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {activeMeta.pages} {ru.documents.review.pagesLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {activeMeta.lines} {ru.documents.review.linesLabel}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
