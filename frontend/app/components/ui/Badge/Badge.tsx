import type {HTMLAttributes} from 'react';
import {tv, type VariantProps} from 'tailwind-variants';

const badgeVariants = tv({
  base: 'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold leading-none whitespace-nowrap',
  variants: {
    variant: {
      neutral: 'border-line bg-paper text-ink-soft',
      ink: 'border-transparent bg-ink text-paper',
      accent: 'border-transparent bg-accent-soft text-accent',
      success: 'border-transparent bg-success-soft text-success',
      danger: 'border-transparent bg-danger-soft text-danger'
    }
  },
  defaultVariants: {variant: 'neutral'}
});

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export const Badge = ({variant, className, ...props}: BadgeProps) => (
  <span {...props} className={badgeVariants({variant, class: className})} />
);
