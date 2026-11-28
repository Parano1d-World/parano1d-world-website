// Release output: a copy of deploy/ with internal notes removed (comments in JS, CSS and HTML; no docs).
// Code is left byte-for-byte except where a comment was. Licence comments (/*! … */ or @license) are kept.
// The build fails if any comment or internal wording survives. Web code is still readable by visitors;
// this hides notes, not the code.
//   node tools/strip-release.mjs <src> <out>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const KEEP = c => c.startsWith('/*!') || /@license|@preserve/.test(c);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);

/** Remove JS comments. Returns { code, removed }. Handles strings, nested template literals and regex literals. */
export function stripJs(src) {
  let out = '', i = 0, removed = 0, last = ''; // last significant token: '' (start), 'word:<w>', 'num', 'punc:<c>', 'str', 'regex'
  const stack = []; // template-literal brace depths
  let depth = 0;
  const n = src.length;
  const regexAllowed = () => {
    if (!last) return true;
    if (last === 'num' || last === 'str' || last === 'regex' || last === 'tmpl') return false;
    if (last.startsWith('word:')) return REGEX_AFTER_WORD.has(last.slice(5));
    const c = last.slice(5); return !(c === ')' || c === ']' || c === '}');
  };
  const dropComment = (start, end, isLine) => {
    const c = src.slice(start, end);
    if (!isLine && KEEP(c)) { out += c; return; }
    removed++;
    const lineStart = out.lastIndexOf('\n') + 1, onlyWs = /^[ \t]*$/.test(out.slice(lineStart));
    if (isLine) {
      if (onlyWs) { out = out.slice(0, lineStart); if (src[end] === '\n') i = end + 1; else if (src.startsWith('\r\n', end)) i = end + 2; return; }
      out = out.replace(/[ \t]+$/, ''); return;
    }
    if (c.includes('\n')) { out = out.replace(/[ \t]+$/, ''); if (!onlyWs) out += '\n'; else out = out.slice(0, lineStart); if (onlyWs && src[end] === '\n') i = end + 1; return; }
    // inline block comment: keep tokens apart
    if (onlyWs && /^[ \t]*\r?\n/.test(src.slice(end))) { out = out.slice(0, lineStart); i = end + src.slice(end).match(/^[ \t]*\r?\n/)[0].length; return; }
    if (!/[\s(\[{,;]$/.test(out) && !/^[\s)\]},;]/.test(src[end] || ' ')) out += ' ';
  };
  const readTemplate = () => { // from just after ` (or after a closing } of ${…}); stops after ` or at ${
    while (i < n) {
      const ch = src[i];
      if (ch === '\\') { out += src.slice(i, i + 2); i += 2; continue; }
      if (ch === '`') { out += ch; i++; last = 'tmpl'; return; }
      if (ch === '$' && src[i + 1] === '{') { out += '${'; i += 2; stack.push(depth); depth = 0; last = 'punc:{'; return; }
      out += ch; i++;
    }
    throw new Error('unterminated template literal');
  };
  while (i < n) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '/' && nx === '/') { const e = src.indexOf('\n', i); const end = e < 0 ? n : (src[e - 1] === '\r' ? e - 1 : e); const s = i; i = end; dropComment(s, end, true); continue; }
    if (ch === '/' && nx === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) throw new Error('unterminated comment'); const s = i; i = e + 2; dropComment(s, e + 2, false); continue; }
    if (ch === '"' || ch === "'") {
      let j = i + 1; while (j < n && src[j] !== ch) { if (src[j] === '\\') j++; if (src[j] === '\n') throw new Error('newline in string at ' + j); j++; }
      out += src.slice(i, j + 1); i = j + 1; last = 'str'; continue;
    }
    if (ch === '`') { out += ch; i++; readTemplate(); continue; }
    if (ch === '/' && regexAllowed()) {
      let j = i + 1, cls = false;
      while (j < n) { const c = src[j]; if (c === '\\') { j += 2; continue; } if (c === '\n') throw new Error('newline in regex at ' + j); if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') break; j++; }
      j++; while (j < n && /[a-z]/i.test(src[j])) j++;
      out += src.slice(i, j); i = j; last = 'regex'; continue;
    }
    if (ch === '{') { depth++; out += ch; i++; last = 'punc:{'; continue; }
    if (ch === '}') {
      if (stack.length && depth === 0) { depth = stack.pop(); out += ch; i++; readTemplate(); continue; }
      depth--; out += ch; i++; last = 'punc:}'; continue;
    }
    if (/[A-Za-z_$\u0080-￿]/.test(ch)) { let j = i + 1; while (j < n && /[\w$\u0080-￿]/.test(src[j])) j++; const w = src.slice(i, j); out += w; i = j; last = (src[i - w.length - 1] === '.' ? 'word:.' : 'word:' + w); if (last === 'word:.') last = 'word:prop'; continue; }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(nx))) { let j = i + 1; while (j < n && /[\w.]/.test(src[j])) j++; out += src.slice(i, j); i = j; last = 'num'; continue; }
    if (/\s/.test(ch)) { out += ch; i++; continue; }
    out += ch; i++; last = 'punc:' + ch;
  }
  if (stack.length) throw new Error('unbalanced template literal');
  return { code: out.replace(/\n{3,}/g, '\n\n'), removed };
}

/** Remove CSS comments (outside strings). */
export function stripCss(src) {
  let out = '', i = 0, removed = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'") { let j = i + 1; while (j < src.length && src[j] !== ch) { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
    if (ch === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) throw new Error('unterminated CSS comment'); const c = src.slice(i, e + 2); if (KEEP(c)) out += c; else { removed++; const ls = out.lastIndexOf('\n') + 1; if (/^[ \t]*$/.test(out.slice(ls)) && /^[ \t]*\r?\n/.test(src.slice(e + 2))) { out = out.slice(0, ls); i = e + 2 + src.slice(e + 2).match(/^[ \t]*\r?\n/)[0].length; continue; } } i = e + 2; continue; }
    out += ch; i++;
  }
  return { code: out.replace(/\n{3,}/g, '\n\n'), removed };
}

/** Remove HTML comments (the site has no inline scripts or styles under its CSP). */
export function stripHtml(src) {
  let removed = 0;
  const code = src.replace(/[ \t]*<!--[\s\S]*?-->[ \t]*(\r?\n)?/g, (m, nl) => { removed++; const lead = /^[ \t]*</.test(m) && m.match(/^[ \t]*/)[0]; return nl && lead !== false && m.startsWith(lead) ? '' : (nl || ''); });
  return { code, removed };
}

// Wording that must never reach a live file. Generic checks live here; the project's own list of internal words
// (names, planning terms) is kept outside the repository and read from P1W_BANNED_TERMS_FILE, or by default from
// ~/.config/parano1d/banned-terms.json: [[pattern, flags, reason], ...].
const GENERIC = [
  [/\bTODO\b|\bFIXME\b|\bXXX\b|\bHACK\b/, 'developer note marker'],
  [/(?:^|[^\w/.-])(?:docs|plans)\/[\w-]+\.md/i, 'internal doc path'],
  [/sourceMappingURL/, 'source map'],
  [/\/Users\/[\w.-]+|\/home\/[\w.-]+\/|C:\\Users\\/, 'local folder path'],
];
export function privateTerms(file = process.env.P1W_BANNED_TERMS_FILE || path.join(os.homedir(), '.config', 'parano1d', 'banned-terms.json')) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).map(([re, flags, why]) => [new RegExp(re, flags || ''), why]); } catch { return []; }
}
export const BANNED = [...GENERIC, ...privateTerms()];
const TEXT = /\.(?:js|mjs|css|html|json|txt|xml|svg|webmanifest)$/i;
const LICENCE = /(?:^|\/)[^/]*LICEN[CS]E[^/]*$/i;

export function buildRelease(src, out, { dropDocs = false, moduleKey = null } = {}) {
  fs.rmSync(out, { recursive: true, force: true });
  const report = { files: 0, comments: 0, problems: [] };
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(src)) {
    const rel = path.relative(src, f).split(path.sep).join('/');
    if (/\.(?:md|map|ts)$/i.test(rel) || /(?:^|\/)\./.test(rel)) { if (!dropDocs) report.problems.push(`${rel}: not allowed in a release`); continue; }
    const dest = path.join(out, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); report.files++;
    if (!TEXT.test(rel)) { fs.copyFileSync(f, dest); continue; }
    let text = fs.readFileSync(f, 'utf8');
    try {
      if (/\.m?js$/.test(rel)) { const r = stripJs(text); text = r.code; report.comments += r.removed; if (stripJs(text).removed) report.problems.push(`${rel}: comment survived stripping`); }
      else if (/\.css$/.test(rel)) { const r = stripCss(text); text = r.code; report.comments += r.removed; }
      else if (/\.(html|svg|xml)$/.test(rel)) { const r = stripHtml(text); text = r.code; report.comments += r.removed; if (/\.svg$/.test(rel)) { const c = stripCss(text); text = c.code; report.comments += c.removed; } }
      else if (/\.json$/.test(rel)) { const strip = v => Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !/^(?:_?comment|note|notes|source|_)$/i.test(k)).map(([k, x]) => [k, strip(x)])) : v; const before = JSON.parse(text), after = strip(before); if (JSON.stringify(before) !== JSON.stringify(after)) { text = JSON.stringify(after) + '\n'; report.comments++; } }
    } catch (e) { report.problems.push(`${rel}: could not strip (${e.message})`); }
    // Version every relative module import of the site's own scripts, so a new release can never run with modules
    // a browser cached from the previous one (the entry script is already versioned in index.html).
    if (moduleKey && /^js\/.*\.m?js$/.test(rel)) text = text.replace(/((?:\bfrom|\bimport)\s*\(?\s*)(['"])(\.{1,2}\/[^'"?]+\.m?js)\2/g, (m, pre, q, spec) => `${pre}${q}${spec}?v=${moduleKey}${q}`);
    fs.writeFileSync(dest, text);
    if (/\.m?js$/.test(rel)) { try { execFileSync(process.execPath, ['--check', dest], { stdio: 'pipe' }); } catch (e) { report.problems.push(`${rel}: stripped file fails node --check: ${String(e.stderr).split('\n').find(l => /Error/.test(l))}`); } }
    // app-links/ids.json holds the wallet apps' store identities (bundle IDs), which must be published as they are.
    if (!LICENCE.test(rel) && !/^app-links\//.test(rel)) for (const [re, why] of BANNED) { const m = text.match(re); if (m) { const ln = text.slice(0, m.index).split('\n').length; report.problems.push(`${rel}:${ln}: ${why} ("${text.slice(m.index, m.index + 40).split('\n')[0]}")`); } }
  }
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [src, out] = process.argv.slice(2);
  if (!src || !out) { console.error('Usage: node tools/strip-release.mjs <src> <out>'); process.exit(2); }
  const r = buildRelease(path.resolve(src), path.resolve(out));
  console.log(`release: ${r.files} files, ${r.comments} comments removed`);
  if (r.problems.length) { console.error(r.problems.join('\n')); process.exit(1); }
}
