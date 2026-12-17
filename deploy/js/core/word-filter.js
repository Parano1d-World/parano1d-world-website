const WORDS = [
  'nigger', 'nigga', 'niggas', 'niggers', 'chink', 'chinks', 'gook', 'gooks', 'spic', 'spics', 'wetback', 'wetbacks', 'kike', 'kikes',
  'raghead', 'ragheads', 'towelhead', 'sandnigger', 'beaner', 'beaners', 'coon', 'coons', 'jigaboo', 'porchmonkey', 'paki', 'pakis',
  'faggot', 'faggots', 'fag', 'fags', 'dyke', 'dykes', 'tranny', 'trannies', 'shemale', 'retard', 'retards', 'retarded', 'spaz', 'mongoloid',
  'cunt', 'cunts', 'whore', 'whores', 'slut', 'sluts', 'rape', 'raped', 'raping', 'rapist', 'pedo', 'pedophile', 'paedophile',
  'porn', 'porno', 'cum', 'blowjob', 'handjob', 'dildo', 'pussy', 'cock', 'cocks', 'dick', 'dicks', 'tits', 'boobs', 'anal', 'nude', 'nudes',
  'motherfucker', 'motherfuckers', 'fuck', 'fucks', 'fucked', 'fucker', 'fuckers', 'fucking', 'fuckin', 'fck', 'fk', 'fuk', 'stfu', 'gtfo',
  'shit', 'shits', 'shitty', 'bullshit', 'bitch', 'bitches', 'bastard', 'bastards', 'asshole', 'assholes', 'wanker', 'twat', 'prick',
  'killyourself', 'kys', 'gas the', 'heil', 'sieg heil', '1488',
];
const STEMS = ['nigg', 'fagg', 'fuck', 'motherf', 'cunt', 'shit', 'bitch', 'whor', 'slut', 'pedoph', 'paedoph', 'rapist', 'retard', 'kike', 'tranny'];
const FOLD = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '8': 'b', '9': 'g' };
const PHRASES = WORDS.filter(w => w.includes(' ')), SINGLE = new Set(WORDS.filter(w => !w.includes(' ')));
function norm(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[0-9!|@$]/g, c => FOLD[c] ?? c).replace(/([a-z])\1{2,}/g, '$1$1');
}
export function offensive(text) {
  const n = norm(text); if (!n) return false;
  const words = n.split(/[^a-z]+/).filter(Boolean);
  for (const w of words) { const w1 = w.replace(/([a-z])\1+/g, '$1'); if (SINGLE.has(w) || SINGLE.has(w1) || STEMS.some(s => w.startsWith(s))) return true; }
  const joined = ' ' + words.join(' ') + ' ', squashed = words.join('');
  if (PHRASES.some(p => joined.includes(' ' + p + ' '))) return true;
  for (const run of (' ' + words.join(' ') + ' ').match(/(?: [a-z](?= ))+/g) || []) { const w = run.replace(/ /g, ''); if (w.length >= 3 && (SINGLE.has(w) || STEMS.some(x => w.startsWith(x)))) return true; }
  if (/(^|[^a-z])(f[*#]+(c?k|ing|in|ed|er|s)?|f[*#]ck|sh[*#]t|b[*#]tch|c[*#]nt|n[*#]gg)/.test(n)) return true;
  return squashed.includes('killyourself');
}
