import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Locale } from '@/i18n/config';
import { t } from '@/i18n/ui';
import { isAbortError } from '@/lib/image-splitter/errors';
import { detectSaveCapabilities } from '@/lib/image-splitter/save';
import type { GenerationRequest, GenerationUpdate } from '@/lib/photos-to-pdf/generate.worker';
import type { PhotoPaper, PaperOrientation } from '@/tools/photos-to-pdf/run';
import { formatBytes } from '@/tools/x-photo-upload-preprocessor/run';
import type { PhotoCompression } from '@/tools/photos-to-pdf/compression';
import { photosField, paperField, orientationField, compressionField } from '@/tools/photos-to-pdf/schema';
import { copy } from '@/tools/photos-to-pdf/ui';
import './PhotosToPdfTool.css';

const PhotoPdfPreview = lazy(() => import('./PhotoPdfPreview'));

type PdfResult = { file: File; url: string; originalSize: number };

function PdfExportActions({ result, locale }: { result: PdfResult; locale: Locale }) {
  const [canShare] = useState(() => detectSaveCapabilities([result.file]).canShareFiles);
  const [status, setStatus] = useState<'idle' | 'sharing' | 'failed'>('idle');

  async function share() {
    setStatus('sharing');
    try {
      await navigator.share({ files: [result.file] });
      setStatus('idle');
    } catch (error) {
      setStatus(isAbortError(error) ? 'idle' : 'failed');
    }
  }

  const saved = 1 - result.file.size / result.originalSize;
  return <div className="photo-pdf-export">
    <div className="photo-pdf-export-buttons">
      <a className="button primary" download={result.file.name} href={result.url}>{copy.download[locale]}</a>
      {canShare && <button type="button" className="photo-pdf-share" onClick={share} disabled={status === 'sharing'}
        aria-label={copy.share[locale]} title={copy.share[locale]}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V3m-4 4 4-4 4 4M7 10H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" />
        </svg>
      </button>}
    </div>
    <p className="photo-pdf-size" aria-live="polite">{copy.size[locale]}{' '}
      <data value={result.file.size} title={result.file.size.toLocaleString(locale) + ' B'}>{formatBytes(result.file.size)}</data>
      {saved >= 0.001 && <span> · −{new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(saved)}</span>}
    </p>
    {status === 'failed' && <p role="alert">{copy.shareFailed[locale]}</p>}
  </div>;
}

export default function PhotosToPdfTool({ locale }: { locale: Locale }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [paper, setPaper] = useState<PhotoPaper>('original');
  const [orientation, setOrientation] = useState<PaperOrientation>('portrait');
  const [compression, setCompression] = useState<PhotoCompression>('none');
  const originalPdf = useRef<Blob | null>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [result, setResult] = useState<PdfResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function clearResult(keepOriginal = false) {
    if (!keepOriginal) originalPdf.current = null;
    setResult(null);
    setError(null);
    setProgress({ completed: 0, total: 0 });
  }

  function select(batch: File[]) {
    clearResult();
    setFiles(batch);
  }

  useEffect(() => {
    if (!files.length) return;
    let worker: Worker | undefined;
    let resultUrl = '';
    let active = true;
    function fail(filename?: string) {
      setError(filename ? copy.invalid[locale] + ' · ' + filename : copy.failed[locale]);
      worker?.terminate();
    }
    try {
      worker = new Worker(new URL('../lib/photos-to-pdf/generate.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<GenerationUpdate>) => {
        if (!active) return;
        if (data.type === 'progress') setProgress({ completed: data.completed, total: data.total });
        if (data.type === 'error') {
          if (data.compression) {
            setError(copy.compressFailed[locale]);
            worker?.terminate();
          } else fail(data.filename);
        }
        if (data.type === 'ready') {
          const name = (files[0].name.replace(/\.[^.]+$/, '') || 'photos') + '.pdf';
          const file = new File([data.pdf], name, { type: 'application/pdf' });
          resultUrl = URL.createObjectURL(file);
          originalPdf.current = data.original;
          setResult({ file, url: resultUrl, originalSize: data.original.size });
          worker?.terminate();
        }
      };
      worker.onerror = () => { if (active) fail(); };
      worker.postMessage({ files, paper, orientation, compression, original: originalPdf.current } satisfies GenerationRequest);
    } catch {
      fail();
    }
    return () => {
      active = false;
      worker?.terminate();
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [files, locale, paper, orientation, compression]);

  return <div className="panel photo-pdf-tool"
    onDragOver={event => event.preventDefault()}
    onDrop={event => {
      event.preventDefault();
      if (event.dataTransfer.files.length) select(Array.from(event.dataTransfer.files));
    }}>
    <input hidden ref={input} type="file" multiple accept={photosField.accept} aria-label={photosField.label[locale]}
      onChange={event => {
        const selection = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        if (selection.length) select(selection);
      }} />
    <div className="photo-pdf-layout">
      <label>{paperField.label[locale]}
        <select value={paper} onChange={event => { clearResult(); setPaper(event.target.value as PhotoPaper); }}>
          {paperField.options.map(option => <option key={option.value} value={option.value}>{option.label[locale]}</option>)}
        </select>
      </label>
      {paper !== 'original' && <label>{orientationField.label[locale]}
        <select value={orientation} onChange={event => { clearResult(); setOrientation(event.target.value as PaperOrientation); }}>
          {orientationField.options.map(option => <option key={option.value} value={option.value}>{option.label[locale]}</option>)}
        </select>
      </label>}
      <label>{compressionField.label[locale]}
        <select value={compression} onChange={event => { clearResult(true); setCompression(event.target.value as PhotoCompression); }}>
          {compressionField.options.map(option => <option key={option.value} value={option.value}>{option.label[locale]}</option>)}
        </select>
      </label>
    </div>
    {!files.length ? <button className="photo-pdf-choose" onClick={() => input.current?.click()}>
      <svg width="40" height="40" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 9v16a2 2 0 0 0 2 2h18" />
        <rect x="9" y="5" width="19" height="18" rx="2" />
        <circle cx="15" cy="11" r="1.5" />
        <path d="m10 21 6-6 4 4 3-3 4 4" />
      </svg>
      {photosField.label[locale]}
    </button> : <>
      <div className="photo-pdf-bar">
        <div className="button-row">
          <button onClick={() => input.current?.click()}>{copy.replace[locale]}</button>
          <button onClick={() => select([])}>{t(locale, 'toolReset')}</button>
        </div>
        {result && <PdfExportActions key={result.url} result={result} locale={locale} />}
      </div>
      {error && <p role="alert">{error}</p>}
      {!error && !result && <p role="status">{copy.generating[locale]} · {progress.completed} / {progress.total || files.length}</p>}
      {result && <Suspense fallback={<p role="status">{t(locale, 'toolLoading')}</p>}>
        <PhotoPdfPreview key={result.url} url={result.url} locale={locale} />
      </Suspense>}
    </>}
  </div>;
}
