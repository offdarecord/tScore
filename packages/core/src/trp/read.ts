/**
 * Small, careful readers for a parsed JSON results file. A results file comes from outside
 * tScore, so nothing in it is trusted: every value is checked for its type before it is used,
 * and anything odd becomes a plain-English problem rather than an exception.
 */

export type Json =
  null | boolean | number | string | readonly Json[] | { readonly [k: string]: Json };
export type JsonObject = { readonly [k: string]: Json };

export function isObject(v: unknown): v is JsonObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function objectAt(o: JsonObject | undefined, key: string): JsonObject | undefined {
  const v = o?.[key];
  return isObject(v) ? v : undefined;
}

export function listAt(o: JsonObject | undefined, key: string): readonly Json[] {
  const v = o?.[key];
  return Array.isArray(v) ? (v as readonly Json[]) : [];
}

export function objectsAt(o: JsonObject | undefined, key: string): readonly JsonObject[] {
  return listAt(o, key).filter(isObject);
}

export function textAt(o: JsonObject | undefined, key: string): string | undefined {
  const v = o?.[key];
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\s+/g, ' ').trim();
  return t === '' ? undefined : t;
}

export function numberAt(o: JsonObject | undefined, key: string): number | undefined {
  const v = o?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

export function booleanAt(o: JsonObject | undefined, key: string): boolean | undefined {
  const v = o?.[key];
  return typeof v === 'boolean' ? v : undefined;
}

/** Text cut to a length, so a long printed value never stops an import. */
export function clip(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max).trimEnd();
}
