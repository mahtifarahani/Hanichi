import {Check, ChevronDown} from 'lucide-react';
import type {CSSProperties} from 'react';
import {
  Button as AriaButton,
  Select as AriaSelect,
  FieldError,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  SelectValue,
  type Key
} from 'react-aria-components';
import {cn} from 'tailwind-variants';

export type SelectOption = {
  id: string;
  label: string;
  description?: string;
  /** Optional inline style for the option label (e.g. previewing a font). */
  style?: CSSProperties;
};

export type SelectProps = {
  label?: string;
  'aria-label'?: string;
  options: SelectOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  errorMessage?: string;
  isDisabled?: boolean;
  /** `sm` is a compact variant for popovers and toolbars. */
  size?: 'md' | 'sm';
  className?: string;
};

export const Select = ({
  label,
  'aria-label': ariaLabel,
  options,
  value,
  onChange,
  placeholder = 'انتخاب کنید',
  errorMessage,
  isDisabled,
  size = 'md',
  className
}: SelectProps) => {
  const selectedOption = options.find((option) => option.id === value);
  const selectedStyle = selectedOption?.style;
  const handleSelectionChange = (key: Key | null) => {
    if (key != null) onChange(String(key));
  };

  return (
    <AriaSelect
      aria-label={!label ? ariaLabel : undefined}
      selectedKey={value}
      onSelectionChange={handleSelectionChange}
      isDisabled={isDisabled}
      isInvalid={!!errorMessage}
      placeholder={placeholder}
      className={cn('flex flex-col', label ? 'gap-2' : 'gap-0', className)}
    >
      {label ? (
        <Label className={cn('font-semibold text-ink-soft', size === 'sm' ? 'text-xs font-bold' : 'text-sm')}>
          {label}
        </Label>
      ) : null}
      <AriaButton
        className={cn(
          'flex w-full cursor-pointer items-center justify-between gap-2 bg-surface text-start text-ink outline-none transition',
          size === 'sm'
            ? 'h-9 rounded-xl border border-line px-3 text-xs font-bold hover:border-ink/40'
            : 'h-12 rounded-2xl border-2 border-line px-4 text-base',
          'focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-50',
          errorMessage && 'border-danger'
        )}
      >
        <SelectValue className="min-w-0 truncate data-[placeholder]:text-ink-soft/60" style={selectedStyle}>
          {({defaultChildren, isPlaceholder}) =>
            isPlaceholder ? defaultChildren : (selectedOption?.label ?? defaultChildren)
          }
        </SelectValue>
        <ChevronDown className="size-4 shrink-0 text-ink-soft" />
      </AriaButton>
      <FieldError className="text-sm text-danger">{errorMessage}</FieldError>
      <Popover className="motion-popover z-50 min-w-(--trigger-width) max-w-[min(90vw,18rem)] overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-lg">
        <ListBox items={options} className="max-h-60 overflow-auto outline-none">
          {(item) => (
            <ListBoxItem
              id={item.id}
              textValue={item.label}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm text-ink outline-none transition data-[focused]:bg-paper data-[selected]:font-bold"
            >
              {({isSelected}) => (
                <>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate" style={item.style}>
                      {item.label}
                    </span>
                    {item.description && (
                      <span className="text-xs leading-relaxed text-ink-soft">{item.description}</span>
                    )}
                  </span>
                  {isSelected && <Check className="size-4 shrink-0 text-accent" />}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
};
