import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('../src/panel-design.css',import.meta.url),'utf8');
const forbidden=[/\.sl-card-(?:header|content)\s*\{[^}]*\bpadding\s*:/g,/\[data-ui=['"]card-(?:header|content)['"]\]\s*\{[^}]*\bpadding\s*:/g];
if(forbidden.some(pattern=>pattern.test(css)))throw Error('Card padding must come from the component spacing variants, not global CSS.');
console.log('PASS: card spacing is owned by component variants, without global padding overrides.');
