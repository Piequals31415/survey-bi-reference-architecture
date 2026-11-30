import { useId } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
  const id = useId();
  return (
    <div className="switch">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        className="switch__control"
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" />
      </button>
      <label htmlFor={id} className="switch__label">
        {label}
        {description && (
          <span id={`${id}-desc`} className="switch__desc">
            {description}
          </span>
        )}
      </label>
    </div>
  );
}
