import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, KpiTile, SegmentedControl, Switch, Tabs } from './index';

describe('Button', () => {
  it('renders variant classes and handles clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" onClick={onClick}>
        Los
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Los' });
    expect(btn).toHaveClass('btn', 'btn--primary');
    expect(btn).toHaveAttribute('type', 'button');
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('Tabs', () => {
  it('supports arrow, Home and End keys', async () => {
    render(
      <Tabs
        label="Test"
        items={[
          { id: 'a', label: 'Erster', content: <p>Inhalt A</p> },
          { id: 'b', label: 'Zweiter', content: <p>Inhalt B</p> },
          { id: 'c', label: 'Dritter', content: <p>Inhalt C</p> },
        ]}
      />,
    );
    const first = screen.getByRole('tab', { name: 'Erster' });
    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Inhalt A')).toBeVisible();
    first.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Zweiter' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Zweiter' })).toHaveFocus();
    expect(screen.getByText('Inhalt B')).toBeInTheDocument();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Dritter' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowRight}');
    expect(first).toHaveAttribute('aria-selected', 'true');
  });
});

describe('Switch', () => {
  it('toggles aria-checked', async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return <Switch checked={on} onChange={setOn} label="Gewichtung" />;
    }
    render(<Harness />);
    const sw = screen.getByRole('switch', { name: 'Gewichtung' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });
});

describe('SegmentedControl', () => {
  it('is a radiogroup with roving tabindex', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Modus"
        value="M1"
        onChange={onChange}
        options={[
          { value: 'M1', label: 'M1' },
          { value: 'M2', label: 'M2' },
        ]}
      />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Modus' })).toBeInTheDocument();
    const m1 = screen.getByRole('radio', { name: 'M1' });
    expect(m1).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'M2' })).toHaveAttribute('tabindex', '-1');
    m1.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('M2');
  });
});

describe('KpiTile', () => {
  it('shows label, value and detail', () => {
    render(<KpiTile label="Match-Rate" value="97,8 %" detail="von 689" meter={0.978} />);
    expect(screen.getByText('Match-Rate')).toBeInTheDocument();
    expect(screen.getByText('97,8 %')).toBeInTheDocument();
    expect(screen.getByText('von 689')).toBeInTheDocument();
  });
});
