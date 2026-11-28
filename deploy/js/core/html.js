import { DASHBOARD } from './local-ports.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
const policy = globalThis.trustedTypes?.createPolicy ? globalThis.trustedTypes.createPolicy('parano1d-html', { createHTML: s => s }) : null;
const BAD_TAGS = new Set(['SCRIPT', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED', 'BASE', 'META', 'LINK', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);
const URL_ATTRS = new Set(['href', 'src', 'action', 'xlink:href', 'poster', 'background']);
const reEscape = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const SAFE_URL = new RegExp('^(?:https:\\/\\/|paramo1d:\\/\\/mining\\/pair\\/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$|#|\\/(?!\\/)|' + reEscape(DASHBOARD) + '(?:#addr=o1[a-z0-9]+&label=[A-Za-z0-9%._~-]*|#uninstall)?$|mailto:support@koajent\\.com(?:\\?[^\\s"<>]*)?$)', 'i');
export const scrubLog = [];

function scrub(root) {
  for (const n of [...root.querySelectorAll('*')]) {
    if (BAD_TAGS.has(n.tagName.toUpperCase())) { scrubLog.push('<' + n.tagName + '>'); n.remove(); continue; }
    for (const a of [...n.attributes]) {
      const name = a.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'style' || (URL_ATTRS.has(name) && !SAFE_URL.test(a.value.trim()))) {
        scrubLog.push(name); n.removeAttribute(a.name);
      }
    }
  }
}
export function setHTML(node, html) {
  if (!node) return;
  const before = scrubLog.length;
  node.innerHTML = policy ? policy.createHTML(String(html)) : String(html);
  scrub(node);
  if (scrubLog.length > before) console.error('[parano1d sanitizer] removed unsafe markup:', scrubLog.slice(before).join(', '));
}
