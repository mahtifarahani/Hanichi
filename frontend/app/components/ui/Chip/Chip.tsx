import {X} from 'lucide-react';
import type {ReactNode} from 'react';
import {Button as AriaButton} from 'react-aria-components';
import {tv, type VariantProps} from 'tailwind-variants';

const chipVariants = tv({
  base: 'inline-flex items-center justify-center gap-1.5 rounded-full border font-semibold whitespace-nowrap transition outline-none',
  variants: {
    variant: {
      solid: 'border-ink bg-ink text-paper',
      subtle:
        'border-line bg-surface text-ink hover:border-ink/40 focus-visible:ring-4 focus-visible:ring-accent/30',
      selected: 'border-accent bg-accent-soft text-accent focus-visible:ring-4 focus-visible:ring-accent/30'
    },
    size: {
      sm: 'h-8 px-3 text-xs',
      md: 'h-9 px-3.5 text-sm'
    }
  },
  defaultVariants: {variant: 'subtle', size: 'md'}
});

export type ChipProps = VariantProps<typeof chipVariants> & {
  children: ReactNode;
  onPress?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  isDisabled?: boolean;
  className?: string;
};

export const Chip = ({
  children,
  variant,
  size,
  onPress,
  onRemove,
  removeLabel = 'حذف',
  isDisabled,
  className
}: ChipProps) => {
  if (onPress && !onRemove) {
    return (
      <AriaButton
        type="button"
        onPress={onPress}
        isDisabled={isDisabled}
        className={chipVariants({variant, size, class: ['cursor-pointer disabled:opacity-50', className]})}
      >
        {children}
      </AriaButton>
    );
  }

  return (
    <span className={chipVariants({variant, size, class: className})}>
      <span>{children}</span>
      {onRemove && (
        <AriaButton
          type="button"
          onPress={onRemove}
          isDisabled={isDisabled}
          aria-label={removeLabel}
          className="-me-1 grid size-5 cursor-pointer place-items-center rounded-full opacity-75 transition outline-none hover:bg-ink/10 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <X className="size-3.5" />
        </AriaButton>
      )}
    </span>
  );
};
