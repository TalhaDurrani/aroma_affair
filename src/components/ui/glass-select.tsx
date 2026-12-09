"use client";

import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SelectContent, SelectItem } from '@/components/ui/select';

export type GlassOption<T extends string = string> = {
  value: T;
  label: string;
  /** Small second line, e.g. "Eau de Parfum" under "EDP". */
  hint?: string;
  /** Optional coloured dot, e.g. for order statuses. */
  dot?: string;
  disabled?: boolean;
};

type Variant = 'field' | 'chip' | 'compact';

const TRIGGER: Record<Variant, string> = {
  // Matches .input-soft: forms.
  field:
    'h-[3.4rem] w-full rounded-2xl px-[1.15rem] text-base border border-ink/10 bg-white',
  // Matches .chip: toolbars such as "Sort".
  chip:
    'h-[2.9rem] rounded-full pl-4 pr-3.5 text-[0.9rem] font-medium border border-ink/[0.07] bg-white',
  // Dense tables (admin).
  compact:
    'h-9 rounded-full pl-3 pr-2.5 text-[13px] font-medium border border-ink/10 bg-white',
};

type Props<T extends string> = {
  value: T;
  onValueChange: (value: T) => void;
  options: GlassOption<T>[];
  /** Accessible name when there is no visible <label htmlFor>. */
  ariaLabel?: string;
  id?: string;
  placeholder?: string;
  variant?: Variant;
  icon?: LucideIcon;
  disabled?: boolean;
  className?: string;
  /** Extra classes for the floating panel. */
  menuClassName?: string;
  align?: 'start' | 'center' | 'end';
};

/**
 * The house dropdown: a pill or field trigger that opens a frosted-glass
 * panel. Built on Radix Select, so keyboard, typeahead and screen readers
 * work the same as a native <select>.
 */
export function GlassSelect<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  id,
  placeholder,
  variant = 'field',
  icon: Icon,
  disabled,
  className,
  menuClassName,
  align = 'start',
}: Props<T>) {
  const current = options.find((o) => o.value === value);

  return (
    <SelectPrimitive.Root value={value} onValueChange={(v) => onValueChange(v as T)} disabled={disabled}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          'group inline-flex items-center justify-between gap-2 text-ink outline-none transition-[border-color,box-shadow,background-color] duration-200',
          'hover:border-ink/25 focus-visible:border-velvet/60 focus-visible:ring-4 focus-visible:ring-velvet/10',
          'data-[state=open]:border-velvet/50 data-[state=open]:ring-4 data-[state=open]:ring-velvet/10',
          'data-[placeholder]:text-ink-soft/70 disabled:cursor-not-allowed disabled:opacity-50',
          TRIGGER[variant],
          className
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {current?.dot && <span className={cn('h-2 w-2 shrink-0 rounded-full', current.dot)} aria-hidden="true" />}
          <span className="truncate">
            <SelectPrimitive.Value placeholder={placeholder}>{current?.label}</SelectPrimitive.Value>
          </span>
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            className={cn(
              'shrink-0 text-ink-soft transition-transform duration-300 group-data-[state=open]:rotate-180',
              variant === 'compact' ? 'h-3.5 w-3.5' : 'h-4 w-4'
            )}
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectContent align={align} sideOffset={4} className={cn('min-w-[var(--radix-select-trigger-width)]', menuClassName)}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={o.disabled} className={cn(variant === 'compact' && 'min-h-10 text-[13px]')}>
            <span className="flex items-center gap-2.5">
              {o.dot && <span className={cn('h-2 w-2 shrink-0 rounded-full', o.dot)} aria-hidden="true" />}
              <span>
                {o.label}
                {o.hint && <span className="block text-xs opacity-60 font-normal">{o.hint}</span>}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </SelectPrimitive.Root>
  );
}
