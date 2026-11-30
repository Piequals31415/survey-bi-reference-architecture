const locale = 'de-DE';

export const fmtInt = (n: number | null | undefined) =>
  n == null ? '–' : n.toLocaleString(locale, { maximumFractionDigits: 0 });

export const fmtNum = (n: number | null | undefined, digits = 2) =>
  n == null
    ? '–'
    : n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtPct = (share: number | null | undefined, digits = 1) =>
  share == null
    ? '–'
    : `${(share * 100).toLocaleString(locale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })} %`;

export const fmtSigned = (n: number, digits = 3) =>
  `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toLocaleString(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export const fmtMs = (ms: number) =>
  ms >= 1000 ? `${fmtNum(ms / 1000, 1)} s` : `${fmtInt(ms)} ms`;
