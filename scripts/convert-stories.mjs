// One-off: converts the old stories.ts into clean JSON for the new site.
import fs from 'node:fs';
const [,, input, outDir] = process.argv;
let src = fs.readFileSync(input, 'utf8').replace(/^﻿/, '');
src = src.replace(/export const /g, 'const ') + '\nreturn storyDataFull;';
const data = new Function(src)();

const CP = {0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,0x017E:0x9E,0x0178:0x9F};
const re = /[Â-ô][\u0080-¿ŒœŠšŸŽžƒˆ˜–—‘-„†-•…‰‹›€™]{1,3}/g;
let fixed = 0;
const fix = s => s.replace(re, m => {
  const bytes = [];
  for (const ch of m) { const c = ch.codePointAt(0); const b = c < 256 ? c : CP[c]; if (b === undefined) return m; bytes.push(b); }
  try { const out = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes)); fixed++; return out; } catch { return m; }
});
const clean = s => fix(s).replace(/\r\n/g, '\n');

const META = [
 ['devils-desire',"The Devil's Desire",'devils-desire.jpg',"Step into a world of dark romance, where shadows bite and desire rules all. Dark, gritty, and deeply possessive.",['Dark Romance','Mafia','BDSM'],'published',1700000000000],
 ['blood-and-silence','Blood and Silence','blood-and-silence.png',"Frank Delaney cleaned up other people's violence so the city could stay civilized. Vera was the dangerous woman who followed the blood right to him.",['Gritty Noir','Hitman','Sensual'],'new',1700000000021],
 ['bound-by-shadows','Bound by Shadows','bound-by-shadows.png',"Private investigator Cal Voss knew which sins he could live with. Lila was the mysterious femme fatale who asked to be bound in the dark alley.",['Gritty Noir','Bondage','Private Eye'],'new',1700000000020],
 ['nameless-encounter','Nameless Encounter','nameless-encounter.png',"Mara and Elias meet in a dying bar on the edge of town, leaving rings and scars behind to share unholy sins in the dark.",['Secret Romance','Gritty Noir','Forbidden'],'new',1700000000019],
 ['cabin-fever','Cabin Fever','cabin-fever.jpg',"She ruined him in court. He’ll ruin her in the dark. 14 hours stranded together in a private overnight train cabin.",['Enemies to Lovers','Forced Proximity','Sensual'],'published',1700000000018],
 ['blood-and-scalpel','Blood and Scalpel','blood-and-scalpel.jpg',"Dr. Adrian Vale is blackmailed into becoming private physician to Dante Rossi, the most ruthless crime boss in the city.",['Dark Romance','Doctor/Mafia','Enemies to Lovers'],'published',1700000000017],
 ['love-under-fire','Love Under Fire','love-under-fire.jpg',"London, November 1943. Lieutenant James Harrington and bookstore keeper Thomas Ashford share forbidden solace during the blackout.",['MM Romance','WWII Historical','Forbidden'],'published',1700000000016],
 ['the-vail-between-us','The Vail Between Us','the-vail-between-us.jpg',"Elara Voss inherits Blackthorn Manor and uncovers a spectral presence that hungers for her soul across the veil of death.",['Gothic Romance','Paranormal','Ghost'],'published',1700000000015],
 ['eyes-for-you','Eyes for You','eyes-for-you.jpg',"My eyes devour the sight before me; there he is, naked and displayed all for me. Pure hunger and decadent worship.",['Sensual Romance','Praise','Erotic'],'published',1700000000001],
 ['we-shall-see','We Shall See','we-shall-see.jpg',"A warm night, a dark drive home, and a lover who demands absolute surrender. Wax, blindfolds, and sweet discipline.",['BDSM','Dom/Sub','Spanking'],'published',1700000000002],
 ['a-night-at-the-water-park','A Night at the Water Park','a-night-at-the-water-park.jpg',"Voyeuristic heat, mutual exploration, and uninhibited passion under after-hours neon lights.",['Voyeurism','Threesome','Sensual'],'published',1700000000003],
 ['you-for-breakfast','You for Breakfast','you-for-breakfast.jpg',"He fed her breakfast... and so much more. Morning sunlight and lingering decadent pleasure.",['Morning Romance','Oral','Erotic'],'published',1700000000004],
 ['same-sunrise','Pleasure Amongst The Pages','same-sunrise.jpg',"A quiet corner in an ancient bookstore, heavy rain outside, and a stranger who knows exactly how to read her body.",['Bookstore','Time Loop','Sensual'],'published',1700000000005],
 ['inherited-hostage','Inherited Hostage','inherited-hostage.jpg',"Taken to pay a debt that was never hers. Locked away with a captor who slowly dismantles every defense.",['Dark Romance','Captivity','Enemies to Lovers'],'published',1700000000006],
 ['concrete-jungle','Concrete Jungle','concrete-jungle.jpg',"Shameless, bold, and unforgettable. Sophia owns every alley and shadow of the metropolis.",['Urban Romance','Exhibitionism'],'published',1700000000007],
 ['cell-7b','Cell 7B','cell-7b.jpg',"Locked behind concrete walls and iron bars with a cellmate who tests every boundary of control.",['Prison Romance','Enemies to Lovers'],'published',1700000000008],
 ['asylum-ties','Asylum Ties','asylum-ties.jpg',"Dr. Elias Voss was warned about Patient 47. Locked down inside Blackthorn Asylum, empathy turns to raw obsession.",['MM Romance','Dark Romance','Psychological'],'published',1700000000009],
 ['a-scholars-secrets',"A Scholar's Secrets",'a-scholars-secrets.jpg',"Intellectual rivalry sparks between two academics behind the locked doors of the private archives.",['Academic Rivalry','Historical'],'published',1700000000010],
 ['desire-has-teeth','Desire Has Teeth','desire-has-teeth.jpg',"Under the full moon, predatory instinct meets irresistible hunger. A creature of the wild claims his mate.",['Paranormal Romance','Werewolf'],'published',1700000000011],
 ['questionable-ethics','Code 3','questionable-ethics.jpg',"Elevated heart rates. Questionable ethics. Excellent technique. An attending physician, an ER nurse, and an EMT in the on-call room.",['MM Romance','Medical','Threesome'],'published',1700000000012],
 ['rooftop-tangles','Rooftop Tangles','rooftop-tangles.jpg',"High above the rain-slicked city streets, neon reflects off wet skin in an intoxicating midnight encounter.",['Cyberpunk','Rooftop Encounter'],'published',1700000000013],
 ['primal-suite','Primal Suite','primal-suite.jpg',"In a penthouse high above Manhattan, civilized games end and raw primal instinct takes complete control.",['Billionaire','Primal Play'],'published',1700000000014],
];

const stories = {}; const books = []; const report = [];
for (const [id,title,cover,synopsis,genreTags,status,createdAt] of META) {
  const raw = data[id]?.pages ?? [];
  let pages = raw.map(p => ({ left: clean(p.left || ''), right: clean(p.right || '') }));
  while (pages.length && !pages.at(-1).left.trim() && !pages.at(-1).right.trim()) pages.pop();   // drop empty trailing spreads
  stories[id] = pages;
  books.push({ id, title: clean(title), slug: id, coverUrl: '/covers/' + cover, synopsis: clean(synopsis), genreTags, status, pageCount: pages.length, source: 'seed', createdAt, updatedAt: createdAt });
  const chars = pages.reduce((n,p)=>n+p.left.length+p.right.length,0);
  report.push(`${id.padEnd(28)} pages=${String(pages.length).padStart(3)} chars=${chars}`);
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outDir + '/library.json', JSON.stringify(books));
fs.writeFileSync(outDir + '/stories.json', JSON.stringify(stories));
console.log(report.join('\n'));
console.log('mojibake sequences repaired:', fixed);
const all = JSON.stringify(stories);
console.log('remaining suspicious chars:', (all.match(/â€|Ã[\u0080-¿]|Â/g) || []).length);
console.log('missing in data:', Object.keys(data).filter(k => !META.find(m => m[0]===k)));
