import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Menu, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { ModelSelect } from '../components/ModelSelect';
import { useStore } from '../lib/store';
import { loadGallery, saveGallery } from '../lib/db';
import type { ModelRef } from '../lib/types';
import { cn, formatDate, uid } from '../lib/utils';

interface GalleryItem {
  id: string;
  url: string;
  prompt: string;
  model: string;
  at: number;
}

const SIZES = [
  { value: '1024x1024', label: 'مربع' },
  { value: '1024x1536', label: 'عمودی' },
  { value: '1536x1024', label: 'افقی' },
];

const IDEAS = [
  'یک گربه فضانورد با کلاه شیشه‌ای، سبک سینمایی، نور طلایی',
  'پوستر مینیمال برای یک اپ هوش مصنوعی با رنگ‌های خاکی',
  'منظره کوهستانی در مه صبحگاهی، نقاشی آبرنگ',
];

export function ImagesScreen({
  onOpenSidebar,
  onOpenSettings,
}: {
  onOpenSidebar: () => void;
  onOpenSettings: (tab?: string) => void;
}) {
  const { providers, runImageGeneration, toast, settings } = useStore();
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<number | null>(null);

  const fallbackModel: ModelRef | null = settings.defaultModel ?? null;
  const [modelRef, setModelRef] = useState<ModelRef | null>(fallbackModel);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadGallery<GalleryItem[]>([]);
      if (cancelled) return;
      setItems(Array.isArray(stored) ? stored.slice(0, 30) : []);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void saveGallery(items.slice(0, 30)), 400);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [items, loaded]);

  useEffect(() => {
    if (!modelRef && fallbackModel) setModelRef(fallbackModel);
  }, [fallbackModel, modelRef]);

  const generate = async () => {
    const text = prompt.trim();
    if (!text) {
      toast('توضیح تصویر را بنویسید', 'info');
      return;
    }
    if (!modelRef) {
      toast('یک مدل تصویرساز انتخاب کنید', 'error');
      return;
    }
    setBusy(true);
    try {
      const url = await runImageGeneration({
        providerId: modelRef.providerId,
        model: modelRef.model,
        prompt: text,
        size,
      });
      setItems((prev) => [
        { id: uid('img'), url, prompt: text, model: modelRef.model, at: Date.now() },
        ...prev,
      ].slice(0, 30));
      toast('تصویر ساخته شد', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'ساخت تصویر ناموفق بود', 'error');
    } finally {
      setBusy(false);
    }
  };

  const providerName = providers.find((p) => p.id === modelRef?.providerId)?.name;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="safe-top sticky top-0 z-20 border-b border-line/70 glass">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="tap rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="باز کردن منو"
          >
            <Menu size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[0.88rem] font-semibold">استودیو عکس</h1>
            <p className="text-[0.66rem] text-muted">تولید تصویر از توضیح متنی</p>
          </div>
          <Wand2 size={17} className="text-accent" />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
          {providers.length === 0 ? (
            <div className="rounded-2xl border border-accent/30 bg-accentSoft p-4 text-[0.78rem] leading-6">
              برای ساخت عکس ابتدا یک پروایدر اضافه کنید (مثلاً OpenAI با مدل gpt-image-1).
              <button
                type="button"
                onClick={() => onOpenSettings('providers')}
                className="tap mt-2 block rounded-xl bg-accent px-3 py-1.5 text-[0.76rem] font-medium text-[var(--accent-ink)]"
              >
                افزودن پروایدر
              </button>
            </div>
          ) : null}

          <div className="rounded-2xl border border-line bg-surface p-3">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="تصویری که می‌خواهی را توصیف کن…"
              className="w-full resize-none bg-transparent px-1 py-1 text-[0.9rem] leading-7 outline-none placeholder:text-muted"
            />
            <div className="mt-1 flex flex-wrap gap-1.5">
              {IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setPrompt(idea)}
                  className="tap max-w-full truncate rounded-full border border-line bg-surface2 px-2.5 py-1 text-[0.66rem] text-muted hover:text-ink"
                >
                  {idea}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <ModelSelect providers={providers} value={modelRef} onChange={setModelRef} />
              <div className="flex overflow-hidden rounded-xl border border-line">
                {SIZES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSize(option.value)}
                    className={cn(
                      'flex-1 py-2 text-[0.7rem]',
                      size === option.value ? 'bg-accentSoft font-medium text-accent' : 'text-muted',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void generate()}
              disabled={busy}
              className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[0.84rem] font-semibold text-[var(--accent-ink)] disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {busy ? 'در حال ساخت تصویر…' : 'ساخت تصویر'}
            </button>
            {providerName ? (
              <p className="mt-2 text-center text-[0.64rem] text-muted">
                پروایدر: {providerName}
                {modelRef ? ` · ${modelRef.model}` : ''}
              </p>
            ) : null}
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line py-10 text-center text-[0.78rem] text-muted">
              تصاویر ساخته‌شده اینجا نمایش داده می‌شوند.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[0.8rem] font-semibold">گالری ({items.length})</h2>
                <button
                  type="button"
                  onClick={() => setItems([])}
                  className="tap flex items-center gap-1 text-[0.68rem] text-muted hover:text-red-400"
                >
                  <Trash2 size={12} /> پاک کردن
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {items.map((item) => (
                  <figure
                    key={item.id}
                    className="group overflow-hidden rounded-2xl border border-line bg-surface"
                  >
                    <div className="relative">
                      <img src={item.url} alt={item.prompt} className="aspect-square w-full object-cover" />
                      <a
                        href={item.url}
                        download={`zuzo-${item.id}.png`}
                        className="tap absolute end-2 top-2 rounded-full bg-black/55 p-2 text-white"
                        aria-label="دانلود تصویر"
                      >
                        <Download size={14} />
                      </a>
                    </div>
                    <figcaption className="p-2">
                      <p className="line-clamp-2 text-[0.68rem] leading-5 text-muted">{item.prompt}</p>
                      <p className="mt-1 text-[0.6rem] text-muted/70">{formatDate(item.at)}</p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
