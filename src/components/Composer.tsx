import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, FolderUp, Loader2, Paperclip, Square, X } from 'lucide-react';
import { ModelChip, ModelPicker } from './ModelPicker';
import { useStore } from '../lib/store';
import { filesToAttachments } from '../lib/files';
import type { Attachment, Chat, ModelRef } from '../lib/types';
import { cn, formatBytes, toFa } from '../lib/utils';

export function Composer({
  chat,
  busy,
  placeholder = 'پیام خود را بنویسید…',
  onSend,
  onStop,
  onModelChange,
  onAddProvider,
}: {
  chat: Chat | null;
  busy: boolean;
  placeholder?: string;
  onSend: (text: string, attachments: Attachment[], modelRef: ModelRef | null) => void | Promise<void>;
  onStop: () => void;
  onModelChange: (ref: ModelRef) => void;
  onAddProvider: () => void;
}) {
  const { providers, settings, toast } = useStore();
  const [text, setText] = useState('');
  const [pending, setPending] = useState<Attachment[]>([]);
  const [processing, setProcessing] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement | null>(null);

  const selected: ModelRef | null = React.useMemo(() => {
    if (chat?.providerId && chat.model) return { providerId: chat.providerId, model: chat.model };
    return settings.defaultModel ?? null;
  }, [chat?.providerId, chat?.model, settings.defaultModel]);

  const selectedProvider = providers.find((p) => p.id === selected?.providerId);
  const chipLabel = selected?.model || 'انتخاب مدل';

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  const addFiles = async (files: FileList | File[] | null) => {
    if (!files || !(files as FileList).length) return;
    const count = (files as FileList).length;
    setProcessing((n) => n + 1);
    try {
      const atts = await filesToAttachments(files);
      setPending((prev) => [...prev, ...atts]);
      const failed = atts.filter((a) => a.note);
      if (failed.length) {
        toast(`${toFa(failed.length)} فایل قابل خواندن نبود`, 'info');
      }
    } catch {
      toast('پردازش فایل ناموفق بود', 'error');
    } finally {
      setProcessing((n) => Math.max(0, n - 1));
      void count;
    }
  };

  const submit = async () => {
    if (busy) return;
    const value = text.trim();
    if (!value && !pending.length) return;
    if (!selected || !selectedProvider) {
      toast('ابتدا یک پروایدر و مدل انتخاب کنید', 'error');
      setPickerOpen(true);
      return;
    }
    const attachments = pending;
    setText('');
    setPending([]);
    await onSend(value, attachments, selected);
    textareaRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter') return;
    const wantsSend = settings.sendOnEnter ? !e.shiftKey : e.metaKey || e.ctrlKey;
    if (wantsSend) {
      e.preventDefault();
      void submit();
    }
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length) {
      e.preventDefault();
      void addFiles(files);
    }
  };

  return (
    <div
      className="safe-bottom px-3 pb-3 pt-1"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void addFiles(e.dataTransfer.files);
      }}
    >
      <div className="mx-auto w-full max-w-3xl">
        <div
          className={cn(
            'rounded-3xl border bg-surface px-2.5 pb-2 pt-2.5 shadow-soft transition-colors',
            dragging ? 'border-accent bg-accentSoft' : 'border-line',
          )}
        >
          {pending.length || processing ? (
            <div className="mb-2 flex flex-wrap gap-1.5 px-1">
              {pending.map((att) => (
                <span
                  key={att.id}
                  className="flex max-w-full items-center gap-2 rounded-xl border border-line bg-surface2 px-2 py-1.5 text-[0.7rem]"
                >
                  {att.kind === 'image' && att.dataUrl ? (
                    <img src={att.dataUrl} alt={att.name} className="h-7 w-7 rounded-md object-cover" />
                  ) : (
                    <span className="rounded-md bg-surface3 px-1.5 py-0.5 text-[0.6rem] uppercase">
                      {att.kind === 'pdf' ? 'PDF' : att.kind === 'text' ? 'TXT' : 'FILE'}
                    </span>
                  )}
                  <span className="max-w-[9rem] truncate">{att.name}</span>
                  <span className="text-[0.62rem] text-muted">{formatBytes(att.size)}</span>
                  <button
                    type="button"
                    onClick={() => setPending((prev) => prev.filter((p) => p.id !== att.id))}
                    aria-label={`حذف ${att.name}`}
                    className="text-muted hover:text-ink"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              {processing ? (
                <span className="flex items-center gap-1.5 rounded-xl border border-line bg-surface2 px-2 py-1.5 text-[0.7rem] text-muted">
                  <Loader2 size={12} className="animate-spin" /> در حال خواندن…
                </span>
              ) : null}
            </div>
          ) : null}

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            rows={1}
            placeholder={placeholder}
            className="max-h-[180px] w-full resize-none bg-transparent px-2 py-1.5 text-[0.94rem] leading-7 outline-none placeholder:text-muted"
            aria-label="متن پیام"
          />

          <div className="mt-1 flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="tap rounded-full p-2 text-muted hover:bg-surface2 hover:text-ink"
                aria-label="پیوست فایل یا عکس"
                title="پیوست فایل یا عکس"
              >
                <Paperclip size={18} />
              </button>
              <button
                type="button"
                onClick={() => folderRef.current?.click()}
                className="tap rounded-full p-2 text-muted hover:bg-surface2 hover:text-ink"
                aria-label="انتخاب پوشه"
                title="انتخاب پوشه"
              >
                <FolderUp size={18} />
              </button>
              <span className="mx-1 h-5 w-px bg-line" />
              <ModelChip
                label={chipLabel}
                providerName={selectedProvider?.name}
                onClick={() => setPickerOpen(true)}
              />
            </div>

            {busy ? (
              <button
                type="button"
                onClick={onStop}
                className="tap flex h-9 w-9 items-center justify-center rounded-full bg-surface3 text-ink"
                aria-label="توقف تولید پاسخ"
              >
                <Square size={14} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submit()}
                disabled={!text.trim() && !pending.length}
                className="tap flex h-9 w-9 items-center justify-center rounded-full text-[var(--accent-ink)] disabled:opacity-40"
                style={{ background: 'var(--accent)' }}
                aria-label="ارسال پیام"
              >
                <ArrowUp size={18} />
              </button>
            )}
          </div>
        </div>

        <p className="mt-1.5 hidden text-center text-[0.66rem] text-muted sm:block">
          {settings.sendOnEnter
            ? 'Enter برای ارسال · Shift + Enter برای خط جدید'
            : 'Ctrl + Enter برای ارسال'}
        </p>
      </div>

      <input
        ref={fileRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={(el) => {
          folderRef.current = el;
          if (el) {
            el.setAttribute('webkitdirectory', '');
            el.setAttribute('directory', '');
          }
        }}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <ModelPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selected={selected}
        onSelect={(ref) => onModelChange(ref)}
        onAddProvider={onAddProvider}
      />
    </div>
  );
}

export function ComposerHint() {
  return (
    <div className="flex items-center justify-center gap-1 pb-2 text-[0.62rem] text-muted">
      <ChevronDown size={11} />
      Zuzo ممکن است اشتباه کند؛ اطلاعات مهم را بررسی کنید.
    </div>
  );
}
