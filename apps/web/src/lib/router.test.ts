import { describe, expect, it } from 'vitest';
import { buildHash, parseHash } from './router';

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
});
