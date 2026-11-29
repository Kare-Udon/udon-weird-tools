import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Locale } from '@/i18n/config';
import { t } from '@/i18n/ui';
import type { GenerationRequest, GenerationUpdate } from '@/lib/photos-to-pdf/generate.worker';
import type { PhotoPaper, PaperOrientation } from '@/tools/photos-to-pdf/run';
import { photosField, paperField, orientationField } from '@/tools/photos-to-pdf/schema';
import { copy } from '@/tools/photos-to-pdf/ui';
import './PhotosToPdfTool.css';

const PhotoPdfPreview = lazy(() => import('./PhotoPdfPreview'));

export default function PhotosToPdfTool({ locale }: { locale: Locale }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [paper, setPaper] = useState<PhotoPaper>('original');
  const [orientation, setOrientation] = useState<PaperOrientation>('portrait');
  const [completed, setCompleted] = useState(0);
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  function clearResult() {
    setUrl('');
    setError(null);
    setCompleted(0);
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
        if (data.type === 'progress') setCompleted(data.completed);
        if (data.type === 'error') fail(data.filename);
        if (data.type === 'ready') {
          resultUrl = URL.createObjectURL(data.pdf);
          setUrl(resultUrl);
          worker?.terminate();
        }
      };
      worker.onerror = () => { if (active) fail(); };
      worker.postMessage({ files, paper, orientation } satisfies GenerationRequest);
    } catch {
      fail();
    }
    return () => {
      active = false;
      worker?.terminate();
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [files, locale, paper, orientation]);

  const downloadName = (files[0]?.name.replace(/\.[^.]+$/, '') || 'photos') + '.pdf';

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
        {url && <a className="button primary" download={downloadName} href={url}>{copy.download[locale]}</a>}
      </div>
      {error && <p role="alert">{error}</p>}
      {!error && !url && <p role="status">{copy.generating[locale]} · {completed} / {files.length}</p>}
      {url && <Suspense fallback={<p role="status">{t(locale, 'toolLoading')}</p>}>
        <PhotoPdfPreview key={url} url={url} locale={locale} />
      </Suspense>}
    </>}
  </div>;
}
