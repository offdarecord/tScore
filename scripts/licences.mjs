// Every library tScore uses, including "dev" ones, must have a licence that lets us ship it
// with an Apache-2.0 app. Electron, React and Mantine are dev dependencies here because the
// build bundles them into the installer, so dev libraries are checked too.
//
// Reads package-lock.json, which records each package's licence for every platform, so it needs
// no install, no network and no extra library. A licence passes if .github/licences.json allows
// it, or lists that package and licence as an exception with a reason. See
// docs/maintainers/security-checks.md.
//
//   node scripts/licences.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Whether an SPDX licence expression is satisfied by the allowed licences:
 * `A OR B` needs one of them, `A AND B` needs both, `A WITH exception` needs A.
 * Anything that isn't a valid expression (missing, "UNLICENSED", "SEE LICENSE IN …") fails.
 */
export function satisfies(expression, allowed) {
  if (typeof expression !== 'string' || !expression.trim()) return false;
  const tokens = expression.match(/\(|\)|[^\s()]+/g) ?? [];
  let i = 0;
  const fail = () => {
    throw new Error(`not an SPDX expression: ${expression}`);
  };
  // Precedence, lowest first: OR, AND, WITH.
  const or = () => {
    let ok = and();
    while (tokens[i] === 'OR') {
      i++;
      ok = and() || ok;
    }
    return ok;
  };
  const and = () => {
    let ok = term();
    while (tokens[i] === 'AND') {
      i++;
      ok = term() && ok;
    }
    return ok;
  };
  const term = () => {
    const t = tokens[i++];
    let ok;
    if (t === '(') {
      ok = or();
      if (tokens[i++] !== ')') fail();
    } else if (t && !['OR', 'AND', 'WITH', ')'].includes(t)) {
      ok = allowed.has(t);
    } else fail();
    if (tokens[i] === 'WITH') i += 2; // an exception only ever adds permissions
    return ok;
  };
  try {
    const ok = or();
    return i === tokens.length && ok;
  } catch {
    return false;
  }
}

/** The package name from a lockfile path: node_modules/a/node_modules/@b/c → @b/c. */
const nameOf = (path) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);

/** An exception's package may end in `*` to cover a family (lightningcss-*). */
const matches = (pattern, name) =>
  pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : pattern === name;

/** Which locked packages fail, given the policy in .github/licences.json. */
export function judge(lock, policy) {
  const allowed = new Set(policy.allowed);
  const failing = [];
  const excepted = [];
  const used = new Set();
  let checked = 0;
  for (const [path, p] of Object.entries(lock.packages ?? {})) {
    // Skip tScore's own workspaces and the links to them.
    if (!path.includes('node_modules/') || p.link) continue;
    checked++;
    const name = nameOf(path);
    const licence = typeof p.license === 'string' ? p.license : (p.license?.type ?? '');
    if (satisfies(licence, allowed)) continue;
    const ex = policy.exceptions.find((e) => matches(e.package, name) && e.licence === licence);
    if (ex) {
      used.add(ex);
      excepted.push({ name, version: p.version, licence, reason: ex.reason });
    } else failing.push({ name, version: p.version, licence: licence || '(none recorded)' });
  }
  const unused = policy.exceptions.filter((e) => !used.has(e));
  return { checked, failing, excepted, unused };
}

function main() {
  const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
  const r = judge(read('../package-lock.json'), read('../.github/licences.json'));

  const byReason = Map.groupBy(r.excepted, (e) => e.reason);
  for (const [reason, list] of byReason)
    console.log(`excepted: ${list.map((e) => e.name).join(', ')} (${list[0].licence}): ${reason}`);
  for (const e of r.unused)
    console.log(
      `::warning::Licence exception for ${e.package} (${e.licence}) is no longer needed. Remove it from .github/licences.json.`,
    );
  for (const p of r.failing)
    console.error(`::error::${p.name}@${p.version} has licence ${p.licence}, which isn't allowed.`);

  if (r.failing.length) {
    console.error(
      'Use another library, or an older version with an allowed licence. If its licence truly ' +
        'works for tScore (say, a build or test tool that never ships in the installer), add an ' +
        'exception with the package, the licence and the reason to .github/licences.json, in a ' +
        "pull request the maintainer approves. Never add a copyleft licence (GPL, AGPL, LGPL) to 'allowed'.",
    );
    process.exit(1);
  }
  console.log(
    `Licences: all ${r.checked} libraries are allowed (${r.excepted.length} by an exception).`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
