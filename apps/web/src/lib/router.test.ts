import { describe, expect, it } from 'vitest';
import { buildHash, hrefFor, parseHash } from './router';

describe('hash router', () => {
  it('parses path and query', () => {
    const loc = parseHash('#/zone/c?t=online_shop&m=M2&k=5');
    expect(loc.path).toBe('/zone/c');
    expect(loc.params.get('t')).toBe('online_shop');
    expect(loc.params.get('k')).toBe('5');
  });

  it('normalizes empty and trailing slashes', () => {
    expect(parseHash('').path).toBe('/');
    expect(parseHash('#').path).toBe('/');
    expect(parseHash('#/pipeline/').path).toBe('/pipeline');
  });

  it('builds hashes', () => {
    expect(buildHash('/gate', new URLSearchParams('k=3'))).toBe('#/gate?k=3');
    expect(buildHash('/', new URLSearchParams())).toBe('#/');
  });

  it('merges a query in the link path with the current query', () => {
    const current = new URLSearchParams('t=online_shop&m=M2&k=5');
    expect(hrefFor('/zone/a', current)).toBe('#/zone/a?t=online_shop&m=M2&k=5');
    expect(hrefFor('/zone/c?tab=linkage', current)).toBe(
      '#/zone/c?t=online_shop&m=M2&k=5&tab=linkage',
    );
    expect(hrefFor('/gate?k=3', current)).toBe('#/gate?t=online_shop&m=M2&k=3');
    expect(hrefFor('/zone/c?tab=methods', new URLSearchParams())).toBe('#/zone/c?tab=methods');
  });

  it('does not carry the view-local tab into other links', () => {
    const current = new URLSearchParams('t=online_shop&tab=linkage');
    expect(hrefFor('/zone/a', current)).toBe('#/zone/a?t=online_shop');
    expect(hrefFor('/zone/c?tab=consent', current)).toBe('#/zone/c?t=online_shop&tab=consent');
  });
});
