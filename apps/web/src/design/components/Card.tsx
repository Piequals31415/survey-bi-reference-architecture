import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  accent?: 'a' | 'b' | 'c' | 'd' | 'g';
  as?: 'section' | 'article' | 'div';
  flush?: boolean;
}

export function Card({
  title,
  subtitle,
  actions,
  accent,
  as: Tag = 'section',
  flush,
  className,
  children,
  ...rest
}: CardProps) {
  const classes = ['card', accent && `card--zone-${accent}`, flush && 'card--flush', className]
    .filter(Boolean)
    .join(' ');
  return (
    <Tag className={classes} {...rest}>
      {(title || actions) && (
        <header className="card__header">
          <div>
            {title && <h3 className="card__title">{title}</h3>}
            {subtitle && <p className="card__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
    </Tag>
  );
}
