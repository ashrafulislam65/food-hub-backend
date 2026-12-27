const chars: Record<string, string> = {
  অ: "o", আ: "a", ই: "i", ঈ: "i", উ: "u", ঊ: "u", ঋ: "ri", এ: "e", ঐ: "oi", ও: "o", ঔ: "ou",
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou",
  ক: "k", খ: "kh", গ: "g", ঘ: "gh", ঙ: "ng", চ: "c", ছ: "ch", জ: "j", ঝ: "jh", ঞ: "n",
  ট: "t", ঠ: "th", ড: "d", ঢ: "dh", ণ: "n", ত: "t", থ: "th", দ: "d", ধ: "dh", ন: "n",
  প: "p", ফ: "f", ব: "b", ভ: "bh", ম: "m", য: "j", র: "r", ল: "l", শ: "s", ষ: "s",
  স: "s", হ: "h", "ৎ": "t", "ং": "ng",
};

// ek e jinish er onno nam, dorkar moto aro add korun
const synonyms = [
  ["মধু", "modhu", "honey"],
  ["ঘি", "ghee", "ghi"],
  ["তেল", "tel", "oil"],
  ["খেজুর", "khejur", "dates"],
  ["সরিষা", "sorisha", "mustard"],
  ["গুড়", "gur", "jaggery"],
  ["আম", "aam", "mango"],
  ["চাল", "chal", "rice"],
  ["বাদাম", "badam", "nuts"],
  ["মসলা", "moshla", "spice"],
];

const clean = (text: string) =>
  text.normalize("NFC").toLowerCase()
    .replace(/\u09AF\u09BC/g, "y")
    .replace(/[\u09A1\u09A2]\u09BC/g, "r");

const words = (text: string) => clean(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

const latin = (word: string) =>
  Array.from(word, (c) => chars[c] ?? c).join("").replace(/[^a-z0-9]/g, "");

// uccharon onujayi chhoto key: মধু, modhu, modu -> md
function key(text: string) {
  const s = text
    .replace(/ph/g, "f")
    .replace(/([kgcjtdpbs])h+/g, "$1")
    .replace(/z/g, "j")
    .replace(/v/g, "b");
  if (!s) return "";
  const first = /^[aeiouw]/.test(s) ? "a" : s[0];
  return (first + s.slice(1).replace(/[aeiouyhw]/g, "")).replace(/([a-z])\1+/g, "$1");
}

function wordMatches(query: string, word: string) {
  if (word.includes(query)) return true;
  const q = latin(query);
  const w = latin(word);
  if (!q) return false;
  if (w.includes(q)) return true;
  const qk = key(q);
  const wk = key(w);
  return qk === wk || (qk.length >= 2 && wk.startsWith(qk));
}

export function matches(search: string, text: string) {
  const target = words(text);
  return words(search).every((query) => {
    const group = synonyms.find((g) => g.some((x) => clean(x) === query));
    const options = group ? [query, ...group.map(clean)] : [query];
    return options.some((o) => target.some((w) => wordMatches(o, w)));
  });
}