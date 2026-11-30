import type { ReactNode } from 'react';

export type Tone = 'neutral' | 'accent' | 'violet' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  /** Status pill with a leading dot. */
  dot?: boolean;
  title?: string;
}

export function Badge({ tone = 'neutral', dot, children, title }: BadgeProps) {
  return (
    <span className={`badge badge--${tone}${dot ? ' badge--dot' : ''}`} title={title}>
      {children}
    </span>
  );
}
