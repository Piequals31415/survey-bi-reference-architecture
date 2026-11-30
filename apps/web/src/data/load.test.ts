import { describe, expect, it } from 'vitest';
import { demoData } from './demoData';
import { DemoDataError, findRun, findTenant, parseDemoData } from './load';

describe('parseDemoData', () => {
  it('rejects missing or outdated packages', () => {
    expect(() => parseDemoData(null)).toThrow(DemoDataError);
    expect(() => parseDemoData({ meta: { schemaVersion: '2.0.0' } })).toThrow(/Schemaversion/);
    expect(() => parseDemoData({ meta: { schemaVersion: '1.0.0' }, tenants: [] })).toThrow(
      /keine Mandanten/,
    );
  });
});

describe('findTenant / findRun', () => {
  it('falls back to the first tenant for unknown ids', () => {
    expect(findTenant(demoData, 'nope').id).toBe(demoData.tenants[0].id);
  });

  it('picks the closest k within the same mode', () => {
    const tenant = demoData.tenants[0];
    expect(findRun(tenant, 'M2', 7).config).toMatchObject({ mode: 'M2', k: 5 });
    expect(findRun(tenant, 'M2', 99).config.k).toBe(10);
    expect(findRun(tenant, undefined, undefined).config.k).toBe(5);
  });
});
