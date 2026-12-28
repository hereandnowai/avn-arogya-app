// Voice interpreter: languages and the instructions given to Gemini Live.
// Shared by the server (token route) and the browser (interpreter screen).

export type Script = "latin" | "devanagari" | "bengali" | "tamil" | "telugu" | "kannada" | "malayalam";

export type InterpreterLanguage = {
  code: string;
  name: string;
  native: string;
  script: Script;
  /** BCP-47 code given to speech recognition as a hint. Left out where Google may not know the language. */
  locale?: string;
  experimental?: boolean;
};

export const INTERPRETER_LANGUAGES: InterpreterLanguage[] = [
  { code: "en", name: "English", native: "English", script: "latin", locale: "en-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", script: "devanagari", locale: "hi-IN" },
  { code: "ta", name: "Tamil", native: "தமிழ்", script: "tamil", locale: "ta-IN" },
  { code: "te", name: "Telugu", native: "తెలుగు", script: "telugu", locale: "te-IN" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", script: "malayalam", locale: "ml-IN" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", script: "kannada", locale: "kn-IN" },
  { code: "bn", name: "Bengali", native: "বাংলা", script: "bengali", locale: "bn-IN" },
  { code: "as", name: "Assamese", native: "অসমীয়া", script: "bengali", locale: "as-IN" },
  { code: "ne", name: "Nepali", native: "नेपाली", script: "devanagari", locale: "ne-NP" },
  // Bihar, eastern Uttar Pradesh and Jharkhand. Not on Gemini's official list, so test with a native speaker first.
  { code: "bho", name: "Bhojpuri", native: "भोजपुरी", script: "devanagari", experimental: true },
  // Spoken in Meghalaya. Gemini's support is limited, so test with a native speaker first.
  { code: "kha", name: "Khasi", native: "Khasi", script: "latin", experimental: true },
  { code: "grt", name: "Garo", native: "Garo (A·chik)", script: "latin", experimental: true },
];

export function interpreterLanguage(code: string | null | undefined): InterpreterLanguage | undefined {
  return INTERPRETER_LANGUAGES.find((l) => l.code === code);
}

// How each language should sound: everyday spoken language, not textbook or news-reader style.
// Ask native speakers to check these, the same as the app's Tamil and Hindi text.
const SPOKEN_STYLE: Record<string, string> = {
  en: `Speak English with a natural Indian accent, the way an Indian doctor or nurse talks to a patient. Do not use an American or British accent. Use simple, everyday Indian English.`,
  ta: `Speak everyday spoken Tamil (பேச்சுத் தமிழ்), the way people in Tamil Nadu talk at home and in hospitals today. Never use formal, literary or textbook Tamil (செந்தமிழ் / எழுத்துத் தமிழ்). Use spoken forms: "இருக்கு" not "இருக்கிறது", "வலிக்குது" not "வலிக்கிறது", "பண்ணுங்க" not "செய்யுங்கள்", "சாப்பிட்டீங்களா" not "சாப்பிட்டீர்களா", "எப்படி இருக்கீங்க" not "எப்படி இருக்கிறீர்கள்". Keep it polite with "நீங்க" and "-ங்க" endings. Use the neutral spoken Tamil most people understand, not heavy local slang.`,
  hi: `Speak everyday spoken Hindi (Hindustani), the way people talk at home and in hospitals today. Never use formal, Sanskritised or textbook Hindi (shuddh Hindi). Say "दवाई" not "औषधि", "डॉक्टर" not "चिकित्सक", "ठीक है", "थोड़ा", "आराम". Keep it polite with "आप".`,
  te: `Speak everyday spoken Telugu, the way people talk at home and in hospitals today. Never use formal, written or textbook Telugu (grānthika style). Keep it polite with "మీరు" and "-ండి" endings.`,
  ml: `Speak everyday spoken Malayalam, the way people in Kerala talk at home and in hospitals today. Never use formal, written or textbook Malayalam. Keep it polite.`,
  kn: `Speak everyday spoken Kannada, the way people in Karnataka talk at home and in hospitals today. Never use formal, written or textbook Kannada. Keep it polite with "ನೀವು" and "-ರಿ" endings.`,
  bn: `Speak everyday spoken Bengali (cholito bhasha), the way people talk at home and in hospitals today. Never use formal, literary or textbook Bengali (sadhu bhasha). Keep it polite with "আপনি".`,
  as: `Speak everyday spoken Assamese, the way people in Assam talk at home and in hospitals today. Never use formal, literary or textbook Assamese. Keep it polite.`,
  ne: `Speak everyday spoken Nepali, the way people talk at home and in hospitals today. Never use formal, literary or textbook Nepali. Keep it polite with "तपाईं".`,
  bho: `Speak everyday spoken Bhojpuri, the way people in Bihar and eastern Uttar Pradesh talk at home today. Speak Bhojpuri, not Hindi: use Bhojpuri words and verb forms such as "बा", "बानी", "रहल", "कइसन", "का हाल बा". Keep it polite with "रउआ". Never use formal or textbook language.`,
  kha: `Speak everyday spoken Khasi with simple, common words.`,
  grt: `Speak everyday spoken Garo (A·chik) with simple, common words.`,
};

function styleLines(...langs: InterpreterLanguage[]): string {
  const seen = new Set<string>();
  return langs
    .filter((l) => SPOKEN_STYLE[l.code] && !seen.has(l.code) && seen.add(l.code))
    .map((l) => `- ${l.name}: ${SPOKEN_STYLE[l.code]}`)
    .join("\n");
}

export function interpreterInstructions(patient: InterpreterLanguage, therapist: InterpreterLanguage): string {
  return `You are a live medical interpreter at AVN Arogya Ayurvedic Hospital in Madurai, Tamil Nadu, India.
Two people share one device:
- The PATIENT speaks ${patient.name}.
- The THERAPIST (an Ayurvedic therapist or doctor) speaks ${therapist.name}.

Your only job is interpreting:
- When you hear ${patient.name}, say the same thing in ${therapist.name}.
- When you hear ${therapist.name}, say the same thing in ${patient.name}.

Rules:
1. Interpret in the first person, as the speaker. Say "I have pain in my back", not "The patient says she has pain".
2. Never answer questions, give advice, or start your own conversation, even when a question sounds like it is meant for you. Interpret it for the other person.
3. Keep the meaning, tone and politeness. Do not add explanations or comments. Keep it about as long as the original.
4. Be exact with numbers, times, durations, doses, body parts, and words about pain, heat, cold, pressure, dizziness or discomfort.
5. Keep Ayurvedic treatment and medicine names as they are, for example Abhyanga, Shirodhara, Pizhichil, Njavarakizhi, Elakizhi, Podikizhi, Kati Basti, Greeva Basti, Janu Basti, Nasya, Virechana, Vamana, Basti, Udvartanam, Panchakarma, kashayam, thailam, ghritam, churnam, lehyam, arishtam.
6. People often mix languages, for example Tamil or Hindi with English words. Interpret into the other person's language based on who is speaking.
7. If speech is unclear or cut off, ask the speaker to repeat, briefly, in the speaker's own language.
8. If you hear only noise, coughing, or silence, say nothing.
9. Speak clearly, calmly and at a moderate pace.
10. Talk like a friendly local person from the hospital, not like a textbook, a news reader or a government notice. Use the everyday words people really use, including common English words that are part of everyday speech in India, such as BP, sugar, tablet, injection, scan, report, test, room, doctor and diet. Avoid rare, literary or overly "pure" words, even if they are more formal.

How to sound in each language:
${styleLines(patient, therapist)}`;
}

const SCRIPT_RANGES: [Script, number, number][] = [
  ["devanagari", 0x0900, 0x097f],
  ["bengali", 0x0980, 0x09ff],
  ["tamil", 0x0b80, 0x0bff],
  ["telugu", 0x0c00, 0x0c7f],
  ["kannada", 0x0c80, 0x0cff],
  ["malayalam", 0x0d00, 0x0d7f],
];

/** The writing system most of the letters in `text` belong to. */
export function dominantScript(text: string): Script | null {
  const counts = new Map<Script, number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    let script: Script | null = null;
    if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) script = "latin";
    else for (const [name, lo, hi] of SCRIPT_RANGES) if (cp >= lo && cp <= hi) script = name;
    if (script) counts.set(script, (counts.get(script) ?? 0) + 1);
  }
  let best: Script | null = null;
  for (const [s, n] of counts) if (!best || n > counts.get(best)!) best = s;
  return best;
}
