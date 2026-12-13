import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  translations,
} from '../src/i18n/translations.js';

function flatten(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      Object.assign(out, flatten(v, key));
    } else {
      out[key] = v;
    }
  }
  return out;
}

describe('French and Arabic translation consistency', () => {
  const frFlat = flatten(translations.fr);
  const arFlat = flatten(translations.ar);
  const frKeys = Object.keys(frFlat);
  const arKeys = Object.keys(arFlat);

  it('defaults to French and supports FR and AR', () => {
    expect(DEFAULT_LANGUAGE).toBe('fr');
    expect(SUPPORTED_LANGUAGES).toEqual(['fr', 'ar']);
  });

  it('has 100% key parity between French and Arabic dictionaries', () => {
    const missingInAr = frKeys.filter((k) => !(k in arFlat));
    const missingInFr = arKeys.filter((k) => !(k in frFlat));

    expect(missingInAr).toEqual([]);
    expect(missingInFr).toEqual([]);
    expect(frKeys.length).toBeGreaterThan(200);
  });

  it('contains no empty or whitespace-only translation strings', () => {
    const emptyFr = frKeys.filter((k) => !String(frFlat[k]).trim());
    const emptyAr = arKeys.filter((k) => !String(arFlat[k]).trim());

    expect(emptyFr).toEqual([]);
    expect(emptyAr).toEqual([]);
  });

  it('preserves identical {placeholder} interpolation variables across FR and AR', () => {
    const mismatches = frKeys.filter((k) => {
      const frPlaceholders = [...String(frFlat[k]).matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',');
      const arPlaceholders = [...String(arFlat[k] || '').matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',');
      return frPlaceholders !== arPlaceholders;
    });

    expect(mismatches).toEqual([]);
  });

  it('resolves every translation key referenced inside src/ in both FR and AR', () => {
    const namespaces = Object.keys(translations.fr).map((ns) => `${ns}.`);
    const usedKeys = new Set();

    function scanDir(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (/\.(js|jsx)$/.test(entry.name)) {
          const content = fs.readFileSync(fullPath, 'utf8');
          for (const match of content.matchAll(/['"]([a-zA-Z]+\.[a-zA-Z0-9_]+)['"]/g)) {
            if (namespaces.some((ns) => match[1].startsWith(ns))) {
              usedKeys.add(match[1]);
            }
          }
        }
      }
    }

    scanDir(path.resolve(process.cwd(), 'src'));
    const undefinedKeys = [...usedKeys].filter((k) => !(k in frFlat) || !(k in arFlat));

    expect(usedKeys.size).toBeGreaterThan(150);
    expect(undefinedKeys).toEqual([]);
  });
});
