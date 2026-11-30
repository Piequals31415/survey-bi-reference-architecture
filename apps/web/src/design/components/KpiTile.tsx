import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface KpiTileProps {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon?: IconName;
  tone?: 'neutral' | 'accent' | 'violet' | 'success' | 'warning' | 'danger';
  /** 0–1, renders a small meter below the value. */
  meter?: number;
}

export function KpiTile({ label, value, detail, icon, tone = 'neutral', meter }: KpiTileProps) {
  return (
    <div className={`kpi kpi--${tone}`}>
      <div className="kpi__head">
        <span className="kpi__label">{label}</span>
        {icon && (
          <span className="kpi__icon">
            <Icon name={icon} size={18} />
          </span>
        )}
      </div>
      <div className="kpi__value num">{value}</div>
      {meter != null && (
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(1, meter)) * 100}%` }} />
        </div>
      )}
      {detail && <div className="kpi__detail">{detail}</div>}
    </div>
  );
}
