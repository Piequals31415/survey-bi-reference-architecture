import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Tone = 'info' | 'success' | 'warning' | 'danger' | 'violet';

const icons: Record<Tone, IconName> = {
  info: 'info',
  success: 'check',
  warning: 'warning',
  danger: 'eyeOff',
  violet: 'shield',
};

interface CalloutProps {
  tone?: Tone;
  title?: ReactNode;
  icon?: IconName;
  children?: ReactNode;
  'data-tour'?: string;
}

export function Callout({ tone = 'info', title, icon, children, 'data-tour': tour }: CalloutProps) {
  return (
    <div className={`callout callout--${tone}`} role="note" data-tour={tour}>
      <Icon name={icon ?? icons[tone]} size={20} className="callout__icon" />
      <div className="callout__content">
        {title && <p className="callout__title">{title}</p>}
        {children && <div className="callout__body">{children}</div>}
      </div>
    </div>
  );
}
