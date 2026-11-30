// Saboot's ears without a key: turn what a loader or driver SAID (Hindi, Hinglish or English, as
// the browser's speech recogniser wrote it, in Devanagari or Latin script) into a handover:
// boxes counted, boxes damaged, seal state, and whether the speaker confirmed the read-back.
// Pure functions. Numbers are the hard part: Hindi 40-99 are irregular words (48 "adtalis" vs
// 58 "atthawan"), so every count is read back as word AND digits before it is sealed.

const DEV_DIGITS = '०१२३४५६७८९';

// Hindi number words 1-100, Devanagari and the common Latin spellings people type or the
// recogniser emits. Index = value.
const HI_DEV = ['', 'एक', 'दो', 'तीन', 'चार', 'पांच', 'छह', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
  'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस',
  'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
  'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी', 'अस्सी',
  'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे',
  'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे', 'सौ'];
const HI_LAT = ['', 'ek', 'do', 'teen', 'char', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das',
  'gyarah', 'barah', 'terah', 'chaudah', 'pandrah', 'solah', 'satrah', 'atharah', 'unnis', 'bees',
  'ikkis', 'baais', 'teis', 'chaubis', 'pachchis', 'chhabbis', 'sattais', 'atthais', 'untees', 'tees',
  'iktees', 'battees', 'taintees', 'chautees', 'paintees', 'chhattees', 'saintees', 'adtees', 'untalis', 'chalis',
  'iktalis', 'bayalis', 'taintalis', 'chavalis', 'paintalis', 'chhiyalis', 'saintalis', 'adtalis', 'unchas', 'pachas',
  'ikyavan', 'bavan', 'tirpan', 'chauvan', 'pachpan', 'chhappan', 'sattavan', 'atthavan', 'unsath', 'saath',
  'iksath', 'basath', 'tirsath', 'chausath', 'painsath', 'chhiyasath', 'sadsath', 'adsath', 'unhattar', 'sattar',
  'ikhattar', 'bahattar', 'tihattar', 'chauhattar', 'pachhattar', 'chhihattar', 'satattar', 'athattar', 'unasi', 'assi',
  'ikyasi', 'bayasi', 'tirasi', 'chaurasi', 'pachasi', 'chhiyasi', 'sattasi', 'athasi', 'navasi', 'nabbe',
  'ikyanve', 'banve', 'tiranve', 'chauranve', 'pachanve', 'chhiyanve', 'sattanve', 'atthanve', 'ninyanve', 'sau'];
// Spellings people and recognisers actually produce for the same words.
const LAT_ALIASES = {
  chaar: 4, panch: 5, chah: 6, chhah: 6, chhe: 6, che: 6, aat: 8, nao: 9, dus: 10, gyara: 11, bara: 12, tera: 13,
  pandra: 15, sola: 16, satra: 17, athara: 18, unnees: 19, bis: 20, pacchis: 25, pachis: 25, tis: 30, chaalis: 40,
  adtaalis: 48, adtalees: 48, artalis: 48, athtalis: 48, atthawan: 58, athavan: 58, atthavan: 58, pachaas: 50,
  sath: 60, saath: 60, sattar: 70, assee: 80, nabbe: 90, nabe: 90, sow: 100, so: 100,
};
const EN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };

const WORD_NUM = new Map();
HI_DEV.forEach((w, n) => { if (w) WORD_NUM.set(w, n); });
HI_LAT.forEach((w, n) => { if (w) WORD_NUM.set(w, n); });
for (const [w, n] of Object.entries({ ...LAT_ALIASES, ...EN })) WORD_NUM.set(w, n);
// "पाँच" with chandrabindu and other variants the recogniser writes
WORD_NUM.set('पाँच', 5); WORD_NUM.set('छः', 6); WORD_NUM.set('छे', 6);

/** Devanagari digits to ASCII, lower case, punctuation to spaces. */
export function normalise(text) {
  return String(text ?? '')
    .replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)))
    .toLowerCase()
    .replace(/[,.!?;:।|()"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The tokens of a normalised sentence, each with the number it says (or null). "forty eight" = 48. */
export function numberTokens(text) {
  const words = normalise(text).split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    let n = /^\d+$/.test(w) ? Number(w) : (WORD_NUM.has(w) ? WORD_NUM.get(w) : null);
    // English tens + unit: "forty eight"
    if (n != null && n >= 20 && n <= 90 && n % 10 === 0 && EN[w] && EN[words[i + 1]] && EN[words[i + 1]] < 10) {
      n += EN[words[i + 1]];
      i += 1;
    }
    out.push({ word: w, n });
  }
  return out;
}

const BOX = /^(box|boxes|boxs|dabba|dabbe|dabbon|dibba|dibbe|डिब्बा|डिब्बे|डिब्बों|बॉक्स|बक्से|बक्सा|carton|cartons|peti|petiyan|पेटी|पेटियां|nag|नग)$/;
const DAMAGE = /^(toota|toote|tuta|tute|tooti|phata|phate|fata|fate|damage|damaged|kharab|गीला|geela|gile|टूटा|टूटे|टूटी|फटा|फटे|खराब|डैमेज)$/;
const SHORT = /^(kam|kum|short|shortage|missing|कम|शॉर्ट|गायब|gayab)$/;
const SEAL = /^(seal|sil|सील)$/;
const SEAL_BROKEN = /^(toota|tuta|tooti|tuti|khula|khuli|broken|open|टूटा|टूटी|खुला|खुली|फटा)$/;
const SEAL_OK = /^(theek|thik|sahi|ok|okay|intact|band|ठीक|सही|बंद)$/;
const YES = /^(haan|han|ha|haa|haanji|ji|sahi|yes|yeah|correct|theek|thik|ok|okay|हाँ|हां|हा|जी|सही|ठीक)$/;
const NO = /^(nahi|nahin|nai|na|no|galat|wrong|नहीं|नही|ना|गलत)$/;

/**
 * One spoken handover -> { boxes, damaged, short, seal: 'ok'|'broken'|null, unclear: [] }.
 * A number counts as boxes when a box word sits next to it; damaged/short when a damage/short word
 * does. The first plain number with no other role is the box count ("48 hai sab").
 */
export function parseHandover(text) {
  const t = numberTokens(text);
  const near = (i, re) => [t[i - 1], t[i + 1], t[i + 2]].some((x) => x && re.test(x.word));
  let boxes = null; let damaged = 0; let short = 0; let seal = null;
  const loose = [];
  for (let i = 0; i < t.length; i += 1) {
    const { n } = t[i];
    if (n == null) continue;
    if (near(i, DAMAGE)) damaged += n;
    else if (near(i, SHORT)) short += n;
    else if (near(i, BOX) && boxes == null) boxes = n;
    else loose.push(n);
  }
  if (boxes == null && loose.length) boxes = loose.shift();
  for (let i = 0; i < t.length; i += 1) {
    if (!SEAL.test(t[i].word)) continue;
    const around = [t[i - 1], t[i + 1], t[i + 2]].filter(Boolean).map((x) => x.word);
    if (around.some((w) => SEAL_BROKEN.test(w))) seal = 'broken';
    else if (around.some((w) => SEAL_OK.test(w))) seal = 'ok';
  }
  // "do box damage" with no count of damage words but "damage" alone means at least one is damaged
  if (!damaged && t.some((x) => DAMAGE.test(x.word))) damaged = 1;
  const unclear = [];
  if (boxes == null) unclear.push('boxes');
  return { boxes, damaged, short, seal, unclear };
}

/** "haan" -> true, "nahi" -> false, anything else -> null (ask again). A "nahi" anywhere wins. */
export function parseConfirm(text) {
  const words = normalise(text).split(' ');
  if (words.some((w) => NO.test(w))) return false;
  if (words.some((w) => YES.test(w))) return true;
  return null;
}

/** The number as a person checks it: Hindi word plus digits, so 48 and 58 never pass for each other. */
export function sayNumber(n) {
  if (!Number.isInteger(n) || n < 0) return String(n);
  const word = n >= 1 && n <= 100 ? HI_DEV[n] : '';
  return word ? `${word} (${n})` : String(n);
}

/** The read-back the speaker must confirm: "अड़तालीस (48) डिब्बे, 2 टूटे, सील ठीक. सही है?" */
export function readBack(h) {
  const parts = [`${sayNumber(h.boxes)} डिब्बे`];
  if (h.damaged) parts.push(`${sayNumber(h.damaged)} टूटे`);
  if (h.short) parts.push(`${sayNumber(h.short)} कम`);
  if (h.seal) parts.push(h.seal === 'ok' ? 'सील ठीक' : 'सील टूटी');
  return `${parts.join(', ')}. सही है?`;
}
