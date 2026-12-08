import React, { useState } from 'react';
import {
  ArrowRight,
  FolderOpen,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { Sheet } from '../components/Sheet';
import { useStore } from '../lib/store';
import { filesToAttachments } from '../lib/files';
import type { Attachment, Project } from '../lib/types';
import { cn, formatDate, relativeTime, toFa, truncate } from '../lib/utils';

const COLORS = ['#c96442', '#3b7ea1', '#3f7d5c', '#7c5cbf', '#c0506f', '#b3762a'];

export function ProjectsScreen({
  onOpenSidebar,
  onOpenProject,
}: {
  onOpenSidebar: () => void;
  onOpenProject: (id: string) => void;
}) {
  const { projects, chats, addProject, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [processing, setProcessing] = useState(false);

  const reset = () => {
    setName('');
    setDescription('');
    setInstructions('');
    setFiles([]);
    setColor(COLORS[0]);
  };

  const create = () => {
    if (!name.trim()) {
      toast('نام پروژه را وارد کنید', 'info');
      return;
    }
    const project = addProject({ name, description, instructions, files, color });
    toast('پروژه ساخته شد', 'success');
    setOpen(false);
    reset();
    onOpenProject(project.id);
  };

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
            <h1 className="text-[0.88rem] font-semibold">پروژه‌ها</h1>
            <p className="text-[0.66rem] text-muted">گفتگوها و دانش یک کار را کنار هم نگه دار</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="tap rounded-lg p-2 text-accent"
            aria-label="پروژه جدید"
          >
            <Plus size={19} />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-2 px-4 py-4">
          {projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center">
              <FolderOpen size={26} className="mx-auto mb-2 text-muted" />
              <p className="text-[0.84rem] font-medium">هنوز پروژه‌ای نیست</p>
              <p className="mx-auto mt-1 max-w-xs text-[0.74rem] leading-6 text-muted">
                پروژه یعنی دستورهای ثابت و فایل‌های دانش برای مجموعه‌ای از گفتگوها.
              </p>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="tap mt-3 rounded-xl bg-accent px-3 py-2 text-[0.78rem] font-medium text-[var(--accent-ink)]"
              >
                ساخت پروژه
              </button>
            </div>
          ) : (
            projects.map((project) => {
              const count = chats.filter((c) => c.projectId === project.id).length;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="tap flex w-full items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 text-start hover:bg-surface2"
                >
                  <span
                    className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[0.9rem] font-bold text-white"
                    style={{ background: project.color }}
                  >
                    {project.name.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.86rem] font-semibold">{project.name}</span>
                    {project.description ? (
                      <span className="mt-0.5 block line-clamp-2 text-[0.72rem] leading-6 text-muted">
                        {project.description}
                      </span>
                    ) : null}
                    <span className="mt-1 flex items-center gap-2 text-[0.64rem] text-muted">
                      <span className="flex items-center gap-1">
                        <MessageSquare size={11} /> {toFa(count)} گفتگو
                      </span>
                      <span>·</span>
                      <span>{formatDate(project.createdAt)}</span>
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="پروژه جدید"
        footer={
          <button
            type="button"
            onClick={create}
            className="tap w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-[var(--accent-ink)]"
          >
            ساخت پروژه
          </button>
        }
      >
        <div className="space-y-3">
          <Field label="نام پروژه">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً بازطراحی وب‌سایت"
              className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </Field>
          <Field label="توضیح کوتاه">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="این پروژه درباره چیست؟"
              className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </Field>
          <Field label="دستورهای پروژه (اختیاری)">
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={4}
              placeholder="مثلاً: همیشه فارسی بنویس، لحن رسمی باشد، کدها با TypeScript…"
              className="w-full resize-none rounded-xl border border-line bg-surface2 px-3 py-2 text-[0.84rem] leading-6 outline-none focus:border-accent"
            />
          </Field>
          <Field label="رنگ">
            <div className="flex gap-2">
              {COLORS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setColor(item)}
                  aria-label={item}
                  className={cn(
                    'h-7 w-7 rounded-full border-2',
                    color === item ? 'border-ink' : 'border-transparent',
                  )}
                  style={{ background: item }}
                />
              ))}
            </div>
          </Field>
          <Field label="فایل‌های دانش (اختیاری)">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-[0.76rem] text-muted">
              <Plus size={14} />
              افزودن فایل متنی یا PDF
              <input
                type="file"
                multiple
                className="hidden"
                onChange={async (e) => {
                  setProcessing(true);
                  const atts = await filesToAttachments(e.target.files || []);
                  setFiles((prev) => [...prev, ...atts.filter((a) => a.text)]);
                  setProcessing(false);
                  e.target.value = '';
                }}
              />
            </label>
            {processing ? <p className="text-[0.7rem] text-muted">در حال خواندن…</p> : null}
            {files.length ? (
              <div className="mt-1.5 space-y-1">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-2 rounded-lg border border-line px-2 py-1 text-[0.7rem] text-muted"
                  >
                    <span className="flex-1 truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((f) => f.id !== file.id))}
                      aria-label="حذف فایل"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </Field>
        </div>
      </Sheet>
    </div>
  );
}

export function ProjectScreen({
  projectId,
  onBack,
  onOpenChat,
  onNewChat,
  onOpenSidebar,
}: {
  projectId: string;
  onBack: () => void;
  onOpenChat: (id: string) => void;
  onNewChat: () => void;
  onOpenSidebar: () => void;
}) {
  const { projects, chats, updateProject, deleteProject, toast } = useStore();
  const project = projects.find((p) => p.id === projectId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Project | null>(project ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!project) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted">
        پروژه پیدا نشد.
        <button type="button" onClick={onBack} className="ms-2 text-accent">
          بازگشت
        </button>
      </div>
    );
  }

  const projectChats = chats
    .filter((c) => c.projectId === project.id)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="safe-top sticky top-0 z-20 border-b border-line/70 glass">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={onBack}
            className="tap rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="بازگشت"
          >
            <ArrowRight size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[0.88rem] font-semibold">{project.name}</h1>
            <p className="text-[0.66rem] text-muted">{toFa(projectChats.length)} گفتگو در این پروژه</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraft(project);
              setEditing(true);
            }}
            className="tap rounded-lg p-2 text-muted hover:text-ink"
            aria-label="ویرایش پروژه"
          >
            <Settings2 size={18} />
          </button>
          <button
            type="button"
            onClick={onOpenSidebar}
            className="tap rounded-lg p-2 text-muted hover:text-ink"
            aria-label="منو"
          >
            <Menu size={18} />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-3 px-4 py-4">
          {project.description ? (
            <p className="text-[0.78rem] leading-6 text-muted">{project.description}</p>
          ) : null}

          <button
            type="button"
            onClick={onNewChat}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-2.5 text-[0.82rem] font-semibold text-[var(--accent-ink)]"
          >
            <Plus size={16} /> گفتگوی جدید در پروژه
          </button>

          {project.instructions ? (
            <div className="rounded-2xl border border-line bg-surface p-3">
              <p className="mb-1 text-[0.72rem] font-semibold text-muted">دستورهای پروژه</p>
              <p className="whitespace-pre-wrap text-[0.76rem] leading-6">{truncate(project.instructions, 500)}</p>
            </div>
          ) : null}

          {project.files.length ? (
            <div className="rounded-2xl border border-line bg-surface p-3">
              <p className="mb-1.5 text-[0.72rem] font-semibold text-muted">دانش پروژه</p>
              <div className="flex flex-wrap gap-1.5">
                {project.files.map((file) => (
                  <span
                    key={file.id}
                    className="rounded-lg border border-line bg-surface2 px-2 py-1 text-[0.68rem] text-muted"
                  >
                    {file.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="mb-1.5 px-1 text-[0.72rem] font-semibold text-muted">گفتگوها</p>
            {projectChats.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-6 text-center text-[0.76rem] text-muted">
                هنوز گفتگویی در این پروژه نیست.
              </p>
            ) : (
              <div className="space-y-1.5">
                {projectChats.map((chat) => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => onOpenChat(chat.id)}
                    className="tap flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-start hover:bg-surface2"
                  >
                    <MessageSquare size={14} className="text-muted" />
                    <span className="min-w-0 flex-1 truncate text-[0.8rem]">{chat.title}</span>
                    <span className="text-[0.64rem] text-muted">{relativeTime(chat.updatedAt)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="tap flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 py-2 text-[0.76rem] text-red-400"
          >
            <Trash2 size={14} /> حذف پروژه
          </button>
        </div>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="ویرایش پروژه" size="md">
        {draft ? (
          <div className="space-y-3">
            <Field label="نام">
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </Field>
            <Field label="توضیح">
              <input
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </Field>
            <Field label="دستورهای پروژه">
              <textarea
                value={draft.instructions}
                onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
                rows={5}
                className="w-full resize-none rounded-xl border border-line bg-surface2 px-3 py-2 text-[0.82rem] leading-6 outline-none focus:border-accent"
              />
            </Field>
            <button
              type="button"
              onClick={() => {
                updateProject(project.id, {
                  name: draft.name.trim() || project.name,
                  description: draft.description,
                  instructions: draft.instructions,
                });
                setEditing(false);
                toast('پروژه به‌روزرسانی شد', 'success');
              }}
              className="tap w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-[var(--accent-ink)]"
            >
              ذخیره تغییرات
            </button>
          </div>
        ) : null}
      </Sheet>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="حذف پروژه" size="sm">
        <p className="text-[0.8rem] leading-6 text-muted">
          پروژه حذف می‌شود ولی گفتگوهای آن باقی می‌مانند. مطمئن هستید؟
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              deleteProject(project.id);
              setConfirmDelete(false);
              onBack();
            }}
            className="tap rounded-xl bg-red-500 py-2 text-sm text-white"
          >
            حذف
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="tap rounded-xl border border-line py-2 text-sm"
          >
            انصراف
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[0.72rem] text-muted">{label}</span>
      {children}
    </label>
  );
}
