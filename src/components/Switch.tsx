import React from 'react';
import { cn } from '../lib/utils';

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'tap relative h-7 w-12 shrink-0 rounded-full border transition-colors',
        checked ? 'border-transparent' : 'border-line bg-surface3',
        disabled && 'opacity-40',
      )}
      style={checked ? { background: 'var(--accent)' } : undefined}
    >
      <span
        className={cn(
          'absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow transition-all',
          checked ? 'start-0.5' : 'start-[22px]',
        )}
        style={{ transitionProperty: 'inset-inline-start' }}
      />
    </button>
  );
}
