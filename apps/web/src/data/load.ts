import type { DemoData, Mode, Run, Tenant } from './types';

export class DemoDataError extends Error {}

/**
 * Light structural check at runtime. Full validation against the JSON schema happens in the
 * tests and in the demo export (#18); here we only guard against a wrong or outdated package.
 */
export function parseDemoData(raw: unknown): DemoData {
  if (typeof raw !== 'object' || raw === null) throw new DemoDataError('Datenpaket fehlt');
  const data = raw as Partial<DemoData>;
  const version = data.meta?.schemaVersion;
  if (!version || !version.startsWith('1.')) {
    throw new DemoDataError(`Nicht unterstützte Schemaversion: ${version ?? 'unbekannt'}`);
  }
  if (!Array.isArray(data.tenants) || data.tenants.length === 0) {
    throw new DemoDataError('Datenpaket enthält keine Mandanten');
  }
  for (const t of data.tenants) {
    if (!Array.isArray(t.runs) || t.runs.length === 0) {
      throw new DemoDataError(`Mandant ${t.id} enthält keine Läufe`);
    }
  }
  if (!data.evaluation) throw new DemoDataError('Datenpaket enthält keine Evaluation');
  return data as DemoData;
}

export function findTenant(data: DemoData, id: string | undefined): Tenant {
  return data.tenants.find((t) => t.id === id) ?? data.tenants[0];
}

export function availableModes(tenant: Tenant): Mode[] {
  return [...new Set(tenant.runs.map((r) => r.config.mode))].sort();
}

export function availableKs(tenant: Tenant, mode?: Mode): number[] {
  return [
    ...new Set(tenant.runs.filter((r) => !mode || r.config.mode === mode).map((r) => r.config.k)),
  ].sort((a, b) => a - b);
}

/** Exact match for mode and k, otherwise the closest available run (same mode preferred). */
export function findRun(tenant: Tenant, mode: Mode | undefined, k: number | undefined): Run {
  const exact = tenant.runs.find((r) => r.config.mode === mode && r.config.k === k);
  if (exact) return exact;
  const sameMode = tenant.runs.filter((r) => r.config.mode === mode);
  const pool = sameMode.length > 0 ? sameMode : tenant.runs;
  const target = k ?? 5;
  return [...pool].sort((a, b) => Math.abs(a.config.k - target) - Math.abs(b.config.k - target))[0];
}
