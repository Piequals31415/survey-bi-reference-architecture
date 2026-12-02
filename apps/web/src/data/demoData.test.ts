import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import schema from '../../../../contracts/demo-data/demo-data.schema.json';
import raw from '@demo-data';
import { demoData } from './demoData';
import { availableKs, availableModes, findRun } from './load';

describe('demo data package', () => {
  it('validates against the JSON schema', () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const ok = validate(raw);
    expect(validate.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('is the pipeline export, not the example data', () => {
    expect(demoData.meta.source).toBe('pipeline');
  });

  it('contains both tenants with runs for M1/M2 × k ∈ {3, 5, 10}', () => {
    expect(demoData.tenants.map((t) => t.id)).toEqual(['stadtwerke_musterstadt', 'online_shop']);
    for (const tenant of demoData.tenants) {
      expect(availableModes(tenant)).toEqual(['M1', 'M2']);
      for (const mode of availableModes(tenant)) {
        expect(availableKs(tenant, mode)).toEqual([3, 5, 10]);
        for (const k of [3, 5, 10]) {
          const run = findRun(tenant, mode, k);
          expect(run.config).toMatchObject({ mode, k });
        }
      }
    }
  });

  it('zone D never publishes a cell below k (R1 smoke test)', () => {
    for (const tenant of demoData.tenants) {
      for (const run of tenant.runs) {
        for (const cell of [...run.zoneD.cells, ...run.zoneD.detail]) {
          if (cell.suppressed) {
            expect(cell.mean).toBeNull();
            expect(cell.n).toBeNull();
          } else {
            expect(cell.n).toBeGreaterThanOrEqual(run.config.k);
          }
        }
        for (const cell of run.gate.after) {
          if (cell.status === 'published') expect(cell.n).toBeGreaterThanOrEqual(run.gate.k);
        }
      }
    }
  });

  it('primary suppression grows with k (H6 pattern in the package)', () => {
    // Only primary suppression is monotone in k; secondary suppression depends on the pattern.
    for (const tenant of demoData.tenants) {
      for (const mode of ['M1', 'M2'] as const) {
        const counts = [3, 5, 10].map(
          (k) => findRun(tenant, mode, k).zoneD.detail.filter((c) => c.reason === 'primary').length,
        );
        expect(counts[0]).toBeLessThanOrEqual(counts[1]);
        expect(counts[1]).toBeLessThanOrEqual(counts[2]);
      }
    }
  });
});
