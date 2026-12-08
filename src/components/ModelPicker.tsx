import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Server } from 'lucide-react';
import { Sheet } from './Sheet';
import { useStore } from '../lib/store';
import type { ModelRef } from '../lib/types';
import { cn, toFa } from '../lib/utils';

export function ModelPicker({
  open,
  onClose,
  selected,
  onSelect,
  onAddProvider,
}: {
  open: boolean;
  onClose: () => void;
  selected: ModelRef | null;
  onSelect: (ref: ModelRef) => void;
  onAddProvider: () => void;
}) {
  const { providers } = useStore();
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers
      .map((provider) => ({
        provider,
        models: provider.models.filter(
          (m) => !q || m.toLowerCase().includes(q) || provider.name.toLowerCase().includes(q),
        ),
      }))
      .filter((group) => group.models.length > 0);
  }, [providers, query]);

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب مدل" size="md">
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface2 px-3 py-2">
          <Search size={15} className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی مدل یا پروایدر…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
            autoFocus
          />
        </div>

        {groups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
            <Server size={22} className="mx-auto mb-2 text-muted" />
            <p className="text-sm text-muted">
              {providers.length === 0
                ? 'هنوز پروایدری اضافه نکرده‌اید.'
                : 'مدلی با این نام پیدا نشد.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map(({ provider, models }) => (
              <div key={provider.id}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[0.72rem] font-semibold text-muted">{provider.name}</span>
                  <span className="text-[0.66rem] text-muted">{toFa(models.length)} مدل</span>
                </div>
                <div className="space-y-1">
                  {models.map((model) => {
                    const isSelected = selected?.providerId === provider.id && selected.model === model;
                    return (
                      <button
                        key={`${provider.id}-${model}`}
                        type="button"
                        onClick={() => {
                          onSelect({ providerId: provider.id, model });
                          onClose();
                        }}
                        className={cn(
                          'tap flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-[0.82rem]',
                          isSelected
                            ? 'border-accent/50 bg-accentSoft'
                            : 'border-line bg-surface hover:bg-surface2',
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate font-mono text-[0.76rem]">{model}</span>
                        {isSelected ? <Check size={15} className="text-accent" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onClose();
            onAddProvider();
          }}
          className="tap flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-2.5 text-[0.82rem] text-muted hover:text-ink"
        >
          <Plus size={15} /> افزودن پروایدر
        </button>
      </div>
    </Sheet>
  );
}

export function ModelChip({
  label,
  providerName,
  onClick,
  disabled,
}: {
  label: string;
  providerName?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="tap flex max-w-[11rem] items-center gap-1.5 rounded-full border border-line bg-surface2 px-2.5 py-1.5 text-[0.72rem] text-muted hover:text-ink disabled:opacity-50"
      title={providerName ? `${providerName} — ${label}` : label}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
      <span className="truncate font-mono text-[0.7rem]">{label}</span>
    </button>
  );
}
