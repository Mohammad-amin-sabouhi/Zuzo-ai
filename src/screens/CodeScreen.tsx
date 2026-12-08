import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderUp,
  Loader2,
  Menu,
  MessageSquare,
  Paperclip,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { Markdown } from '../components/Markdown';
import { ModelSelect } from '../components/ModelSelect';
import { useStore } from '../lib/store';
import { streamChat } from '../lib/api';
import { CODE_SYSTEM_PROMPT } from '../lib/prompts';
import type { ModelRef } from '../lib/types';
import { cn, copyText, downloadText, estimateTokens, uid } from '../lib/utils';

interface CodeFile {
  id: string;
  name: string;
  content: string;
}

interface CodeMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}

export function CodeScreen({
  onOpenSidebar,
  onOpenSettings,
}: {
  onOpenSidebar: () => void;
  onOpenSettings: (tab?: string) => void;
}) {
  const { providers, settings, recordUsage, toast } = useStore();
  const [tab, setTab] = useState<'chat' | 'files' | 'preview'>('chat');
  const [files, setFiles] = useState<CodeFile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CodeMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [modelRef, setModelRef] = useState<ModelRef | null>(settings.defaultModel ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeFile = files.find((f) => f.id === activeId) || null;

  const importFiles = async (list: FileList | null) => {
    if (!list || !list.length) return;
    const next: CodeFile[] = [];
    for (const file of Array.from(list).slice(0, 40)) {
      if (file.size > 900_000) continue;
      try {
        const content = await file.text();
        next.push({ id: uid('file'), name: file.name, content });
      } catch {
        /* skip */
      }
    }
    if (!next.length) {
      toast('فایلی خوانده نشد (حداکثر ۹۰۰ کیلوبایت)', 'info');
      return;
    }
    setFiles((prev) => {
      const names = new Set(prev.map((f) => f.name));
      return [...prev, ...next.filter((f) => !names.has(f.name))];
    });
    if (!activeId && next[0]) setActiveId(next[0].id);
    toast(`${next.length} فایل اضافه شد`, 'success');
    setTab('files');
  };

  const send = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    const provider = providers.find((p) => p.id === modelRef?.providerId);
    if (!provider || !modelRef) {
      toast('یک مدل انتخاب کنید', 'error');
      return;
    }
    const context = files
      .map((f) => `<file name="${f.name}">\n${f.content}\n</file>`)
      .join('\n\n')
      .slice(0, 60_000);
    const system = `${CODE_SYSTEM_PROMPT}\n\n${
      files.length ? `فایل‌های فضای کاری:\n${context}` : 'فضای کاری خالی است.'
    }${activeFile ? `\n\nفایل فعال: ${activeFile.name}` : ''}`;

    const userMessage: CodeMessage = { id: uid('cm'), role: 'user', content: text };
    const assistantId = uid('cm');
    setMessages((prev) => [
      ...prev,
      userMessage,
      { id: assistantId, role: 'assistant', content: '', streaming: true },
    ]);
    setInput('');
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let output = '';
    try {
      for await (const event of streamChat({
        provider,
        model: modelRef.model,
        messages: [
          { role: 'system', content: system },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: text },
        ],
        signal: controller.signal,
      })) {
        if (event.type === 'text') {
          output += event.value;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + event.value } : m)),
          );
        }
      }
      recordUsage({
        providerId: provider.id,
        providerName: provider.name,
        model: modelRef.model,
        input: estimateTokens(system + text),
        output: estimateTokens(output),
        kind: 'code',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطای نامشخص';
      toast(message, 'error');
    } finally {
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
      );
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const updateActive = (content: string) => {
    if (!activeId) return;
    setFiles((prev) => prev.map((f) => (f.id === activeId ? { ...f, content } : f)));
  };

  const isHtml = activeFile?.name.endsWith('.html') || activeFile?.name.endsWith('.htm');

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
            <h1 className="font-mono text-[0.86rem] font-semibold tracking-tight">ZuzoCode</h1>
            <p className="text-[0.66rem] text-muted">فضای کار کدنویسی با هوش مصنوعی</p>
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="tap rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="افزودن فایل"
          >
            <Plus size={19} />
          </button>
        </div>
        <div className="mx-auto flex w-full max-w-3xl gap-1 px-3 pb-2">
          {[
            { key: 'chat' as const, label: 'چت', icon: <MessageSquare size={13} /> },
            { key: 'files' as const, label: `فایل‌ها (${files.length})`, icon: <FileCode2 size={13} /> },
            { key: 'preview' as const, label: 'پیش‌نمایش', icon: <Eye size={13} /> },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'tap flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-[0.72rem]',
                tab === item.key ? 'bg-surface2 font-medium text-ink' : 'text-muted',
              )}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'chat' ? (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-3">
            {providers.length === 0 ? (
              <div className="rounded-2xl border border-accent/30 bg-accentSoft p-3 text-[0.76rem]">
                برای استفاده از ZuzoCode یک پروایدر اضافه کنید.
                <button
                  type="button"
                  onClick={() => onOpenSettings('providers')}
                  className="tap ms-2 rounded-lg bg-accent px-2 py-1 text-[0.72rem] text-[var(--accent-ink)]"
                >
                  افزودن
                </button>
              </div>
            ) : (
              <ModelSelect providers={providers} value={modelRef} onChange={setModelRef} />
            )}

            {messages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line p-5 text-center text-[0.78rem] leading-6 text-muted">
                سؤال کدنویسی بپرس، فایل یا پوشه پروژه را اضافه کن و خروجی را در ادیتور ویرایش کن.
              </div>
            ) : (
              messages.map((message) =>
                message.role === 'user' ? (
                  <div
                    key={message.id}
                    className="ms-auto max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-ee-md bg-surface2 px-3 py-2 text-[0.86rem] leading-7"
                  >
                    {message.content}
                  </div>
                ) : (
                  <div key={message.id} className="rounded-2xl border border-line bg-surface px-3 py-2">
                    <Markdown content={message.content || ' '} />
                    {message.streaming ? <span className="caret" /> : null}
                  </div>
                ),
              )
            )}
          </div>
        ) : tab === 'files' ? (
          <div className="mx-auto w-full max-w-3xl px-4 py-3">
            <div className="mb-2 flex gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line py-2 text-[0.74rem] text-muted hover:text-ink"
              >
                <Paperclip size={14} /> افزودن فایل
              </button>
              <button
                type="button"
                onClick={() => folderRef.current?.click()}
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line py-2 text-[0.74rem] text-muted hover:text-ink"
              >
                <FolderUp size={14} /> افزودن پوشه
              </button>
            </div>

            {files.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[0.78rem] text-muted">
                هنوز فایلی اضافه نشده است.
              </div>
            ) : (
              <>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {files.map((file) => (
                    <span
                      key={file.id}
                      className={cn(
                        'flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[0.68rem]',
                        activeId === file.id
                          ? 'border-accent/50 bg-accentSoft text-accent'
                          : 'border-line bg-surface text-muted',
                      )}
                    >
                      <button type="button" onClick={() => setActiveId(file.id)} className="max-w-[8rem] truncate">
                        {file.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFiles((prev) => prev.filter((f) => f.id !== file.id));
                          if (activeId === file.id) setActiveId(null);
                        }}
                        aria-label={`حذف ${file.name}`}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>

                {activeFile ? (
                  <div className="overflow-hidden rounded-2xl border border-line bg-[var(--code-bg)]">
                    <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
                      <span className="truncate font-mono text-[0.68rem] text-muted">{activeFile.name}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            void copyText(activeFile.content);
                            toast('کد کپی شد', 'success');
                          }}
                          className="tap rounded-md p-1 text-muted hover:text-ink"
                          aria-label="کپی"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadText(activeFile.content, activeFile.name)}
                          className="tap rounded-md p-1 text-muted hover:text-ink"
                          aria-label="دانلود"
                        >
                          <Download size={13} />
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={activeFile.content}
                      onChange={(e) => updateActive(e.target.value)}
                      spellCheck={false}
                      dir="ltr"
                      className="min-h-[55vh] w-full resize-y bg-transparent p-3 font-mono text-[0.76rem] leading-6 outline-none"
                    />
                  </div>
                ) : (
                  <p className="text-center text-[0.74rem] text-muted">یک فایل را انتخاب کنید.</p>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl px-4 py-3">
            {!activeFile ? (
              <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[0.78rem] text-muted">
                برای پیش‌نمایش، یک فایل HTML اضافه و انتخاب کن.
              </div>
            ) : isHtml ? (
              <iframe
                title="پیش‌نمایش"
                srcDoc={activeFile.content}
                sandbox="allow-scripts allow-forms allow-modals"
                className="h-[62vh] w-full rounded-2xl border border-line bg-white"
              />
            ) : (
              <pre
                dir="ltr"
                className="max-h-[62vh] overflow-auto rounded-2xl border border-line bg-[var(--code-bg)] p-3 text-left font-mono text-[0.72rem] leading-6"
              >
                {activeFile.content}
              </pre>
            )}
          </div>
        )}
      </div>

      {tab === 'chat' ? (
        <div className="safe-bottom px-3 pb-3">
          <div className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-3xl border border-line bg-surface px-2 py-2 shadow-soft">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="tap rounded-full p-2 text-muted hover:text-ink"
              aria-label="پیوست فایل"
            >
              <Paperclip size={18} />
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder="سؤال کدنویسی خود را بنویسید…"
              className="max-h-32 flex-1 resize-none bg-transparent py-2 text-[0.9rem] leading-6 outline-none placeholder:text-muted"
            />
            {streaming ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="tap rounded-full bg-surface3 p-2"
                aria-label="توقف"
              >
                <Loader2 size={17} className="animate-spin" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void send()}
                disabled={!input.trim()}
                className="tap rounded-full p-2 text-[var(--accent-ink)] disabled:opacity-40"
                style={{ background: 'var(--accent)' }}
                aria-label="ارسال"
              >
                <Save size={17} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="safe-bottom" />
      )}

      <input
        ref={fileRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void importFiles(e.target.files);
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
          void importFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
