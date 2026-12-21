// Devanagari -> Hinglish (Roman) for captions, e.g. "नाम जप मत छोड़ो" -> "naam jap mat chhodo".
// Rule-based with simple schwa deletion; good enough for casual captions, editable afterwards.
const V = {"अ":"a","आ":"aa","इ":"i","ई":"ee","उ":"u","ऊ":"oo","ऋ":"ri","ए":"e","ऐ":"ai","ओ":"o","औ":"au","ऑ":"o"};
const M = {"ा":"aa","ि":"i","ी":"ee","ु":"u","ू":"oo","ृ":"ri","े":"e","ै":"ai","ो":"o","ौ":"au","ॉ":"o","ॅ":"e"};
const C = {"क":"k","ख":"kh","ग":"g","घ":"gh","ङ":"n","च":"ch","छ":"chh","ज":"j","झ":"jh","ञ":"n","ट":"t","ठ":"th","ड":"d","ढ":"dh","ण":"n",
  "त":"t","थ":"th","द":"d","ध":"dh","न":"n","प":"p","फ":"ph","ब":"b","भ":"bh","म":"m","य":"y","र":"r","ल":"l","व":"v","श":"sh","ष":"sh",
  "स":"s","ह":"h","क़":"q","ख़":"kh","ग़":"g","ज़":"z","ड़":"d","ढ़":"rh","फ़":"f","य़":"y"};
const NUKTA = {"क":"q","ख":"kh","ग":"g","ज":"z","ड":"d","ढ":"rh","फ":"f"};
const SIGNS = {"ं":"n","ँ":"n","ः":"h","्":"","़":"","।":".","॥":"."};

function word(w) {
  const out = []; // [{t:text, inherent:bool}]
  const chars = [...w];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], nx = chars[i + 1];
    if (C[ch] !== undefined) {
      let base = C[ch];
      if (nx === "़") { base = NUKTA[ch] || base; i++; }
      const after = chars[i + 1];
      if (after === "्") { out.push({ t: base }); i++; }
      else if (M[after] !== undefined) { out.push({ t: base + M[after] }); i++; }
      else out.push({ t: base, inherent: true });
    } else if (V[ch] !== undefined) out.push({ t: V[ch] });
    else if (SIGNS[ch] !== undefined) out.push({ t: SIGNS[ch] });
    else out.push({ t: ch });
  }
  // schwa deletion: drop the inherent 'a' at word end, and in the middle when the next syllable carries a vowel
  return out.map((s, i) => {
    if (!s.inherent) return s.t;
    const last = i === out.length - 1 || !/[a-z]/i.test(out[i + 1]?.t || "");
    if (last) return out.length === 1 ? s.t + "a" : s.t;
    const next = out[i + 1], nextNext = out[i + 2];
    if (i > 0 && next && !next.inherent && nextNext) return s.t;       // e.g. समझना -> samajhna-ish
    return s.t + "a";
  }).join("").replace(/aa(?=[^a-z]|$)/g, "a").replace(/ee$/, "i");
}

const COMMON = {"नहीं":"nahi","है":"hai","हैं":"hain","में":"mein","मैं":"main","क्या":"kya","क्यों":"kyun","कृष्ण":"Krishna",
  "राधे":"Radhe","राधा":"Radha","भगवान":"Bhagwan","महाराज":"Maharaj","जी":"ji","हम":"hum","तुम":"tum","आप":"aap","यह":"yeh","वह":"woh",
  "और":"aur","भी":"bhi","कुछ":"kuch","सब":"sab","बहुत":"bahut","समझना":"samajhna","समझो":"samjho"};
export function toHinglish(text) {
  return text.replace(/[\u0900-\u097F]+/g, w => COMMON[w] || word(w));
}
