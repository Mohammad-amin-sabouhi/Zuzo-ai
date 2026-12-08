import React from 'react';
import type { ModelRef, Provider } from '../lib/types';
import { cn } from '../lib/utils';

export function toModelValue(ref: ModelRef | null): string {
  return ref ? `${ref.providerId}::${ref.model}` : '';
}

export function fromModelValue(value: string): ModelRef | null {
  if (!value) return null;
  const index = value.indexOf('::');
  if (index < 0) return null;
  return { providerId: value.slice(0, index), model: value.slice(index + 2) };
}

export function ModelSelect({
  providers,
  value,
  onChange,
  className,
  placeholder = 'انتخاب مدل',
}: {
  providers: Provider[];
  value: ModelRef | null;
  onChange: (ref: ModelRef) => void;
  className?: string;
  placeholder?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <select
        value={toModelValue(value)}
        onChange={(e) => {
          const ref = fromModelValue(e.target.value);
          if (ref) onChange(ref);
        }}
        className="w-full appearance-none rounded-xl border border-line bg-surface px-3 py-2 pe-8 text-[0.8rem] outline-none focus:border-accent"
        aria-label={placeholder}
      >
        <option value="">{placeholder}</option>
        {providers.map((provider) => (
          <optgroup key={provider.id} label={provider.name}>
            {provider.models.map((model) => (
              <option key={`${provider.id}-${model}`} value={`${provider.id}::${model}`}>
                {model}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted">▾</span>
    </div>
  );
}
