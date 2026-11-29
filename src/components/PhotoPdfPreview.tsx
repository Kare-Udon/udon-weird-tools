import { useEffect, useRef, useState } from 'react';
import { AnnotationEditorType, AnnotationMode, getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { EventBus, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url';
import type { Locale } from '@/i18n/config';
import { copy } from '@/tools/photos-to-pdf/ui';

GlobalWorkerOptions.workerSrc = workerUrl;

export default function PhotoPdfPreview({ url, locale }: { url: string; locale: Locale }) {
  const container = useRef<HTMLDivElement>(null);
  const reader = useRef<PDFViewer | null>(null);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState('1');
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const lifetime = new AbortController();
    const eventBus = new EventBus();
    const options = {
      container: container.current, eventBus, abortSignal: lifetime.signal,
      textLayerMode: 0, annotationMode: AnnotationMode.DISABLE, annotationEditorMode: AnnotationEditorType.DISABLE,
    };
    const viewer = new PDFViewer(options);
    reader.current = viewer;
    eventBus.on('pagesinit', () => {
      viewer.currentScaleValue = 'page-fit';
      setTotal(viewer.pagesCount);
    });
    eventBus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
      setPage(pageNumber);
      setDraft(String(pageNumber));
    });
    eventBus.on('pagerendered', ({ error }: { error?: Error }) => { if (error) setError(true); });
    const resize = new ResizeObserver(() => {
      const scale = viewer.currentScaleValue;
      if (scale === 'page-fit' || scale === 'page-width') viewer.currentScaleValue = scale;
    });
    resize.observe(container.current);
    const task = getDocument({ url, useWasm: false, stopAtErrors: true });
    task.promise.then(doc => { if (!lifetime.signal.aborted) viewer.setDocument(doc); })
      .catch(() => { if (!lifetime.signal.aborted) setError(true); });
    return () => {
      resize.disconnect();
      lifetime.abort();
      reader.current = null;
      viewer.setDocument(null);
      void viewer.l10n?.destroy();
      void task.destroy();
    };
  }, [url]);

  function goTo(number: number) {
    if (reader.current && total) {
      const target = Math.min(total, Math.max(1, number));
      reader.current.currentPageNumber = target;
      setDraft(String(target));
    }
  }

  return <section className="photo-pdf-preview" aria-label={copy.preview[locale]}>
    <div className="photo-pdf-toolbar">
      <div className="photo-pdf-pager">
        <button disabled={page <= 1} aria-label={copy.previous[locale]} onClick={() => goTo(page - 1)}>‹</button>
        <input type="number" inputMode="numeric" aria-label={copy.page[locale]} min="1" max={total || 1}
          value={draft} disabled={!total} onChange={event => setDraft(event.target.value)}
          onFocus={event => event.currentTarget.select()}
          onBlur={() => goTo(/^\d+$/.test(draft) ? Number(draft) : page)}
          onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
        <span>/ {total || '…'}</span>
        <button disabled={page >= total} aria-label={copy.next[locale]} onClick={() => goTo(page + 1)}>›</button>
      </div>
      <select aria-label={copy.zoom[locale]} defaultValue="page-fit" disabled={!total}
        onChange={event => { if (reader.current) reader.current.currentScaleValue = event.target.value; }}>
        <option value="page-fit">{copy.pageFit[locale]}</option>
        <option value="page-width">{copy.pageWidth[locale]}</option>
        {[0.5, 0.75, 1, 1.5, 2, 3].map(scale => <option key={scale} value={scale}>{scale * 100}%</option>)}
      </select>
    </div>
    {error && <p role="alert">{copy.previewFailed[locale]}</p>}
    <div className="photo-pdf-stage">
      <div className="photo-pdf-scroll" ref={container} tabIndex={0} aria-label={copy.preview[locale]}>
        <div className="pdfViewer" />
      </div>
    </div>
  </section>;
}
