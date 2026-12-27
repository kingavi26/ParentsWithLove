// Voice support: speech-to-text for the mic button, text-to-speech for the
// "read replies aloud" toggle. Both go through OpenAI (Whisper for
// transcription, the TTS API for spoken replies) — real per-call cost on
// the same OpenAI account as the chat/review calls, so both endpoints are
// behind requireAuth and this module is a no-op (returns isVoiceAvailable:
// false) whenever OPENAI_API_KEY isn't set, same convention as reply-engine.js.

const hasRealKey = Boolean(process.env.OPENAI_API_KEY);

let client = null;
let toFile = null;
if (hasRealKey) {
  const OpenAI = require("openai");
  toFile = OpenAI.toFile;
  client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const TRANSCRIBE_MODEL = process.env.TRANSCRIBE_MODEL || "whisper-1";
// Read-aloud voice (26 Dec 2026, Shahrokh: "a woman's voice, much smoother,
// warmer"). gpt-4o-mini-tts can be told HOW to speak; "coral" is a warm
// female voice. If that model is ever unavailable, we fall back to the
// older tts-1 with the female "nova" voice so read-aloud keeps working.
// 26 Dec (later): coral sounded a bit authoritative; shimmer is softer.
const TTS_MODEL = process.env.TTS_MODEL || "gpt-4o-mini-tts";
const TTS_VOICE = process.env.TTS_VOICE || "shimmer";
const TTS_FALLBACK_MODEL = "tts-1";
const TTS_FALLBACK_VOICE = "nova";
// How the voice should sound (Shahrokh, 26 Dec: "like a real, caring person,
// not robotic, not AI; parents should feel calm hearing it; correct
// pronunciation; the same in every language, English too").
const TTS_INSTRUCTIONS =
  process.env.TTS_INSTRUCTIONS ||
  [
    "Voice: a soft, warm, gentle woman, a kind friend who has raised children herself. A real person, not an AI, a narrator, a teacher or an expert.",
    "Tone: tender, encouraging and comforting, never authoritative, instructive, firm or lecturing. She is on the parent's side, not above them. Every suggestion sounds like a gentle, loving idea offered by a friend (\"you could try...\"), never like an instruction or a rule. The parent listening may be tired, worried or feeling guilty; after hearing her they should feel calmer, understood and less alone.",
    "Delivery: relaxed and conversational, the way a caring friend talks over a cup of tea. Soft volume, a gentle smile in the voice, slightly slower than normal speech, with soft natural pauses between sentences. Warm, light endings to sentences, never clipped or falling hard. Never robotic, flat, newsreader-like, salesy or overly cheerful.",
    "Pronunciation: speak as a native speaker of the text's language, with a natural, standard accent and every word pronounced correctly and clearly. Never use an English accent for another language.",
    "Words a parent could say to their child (often in quotes) are said very softly and lovingly, as if to the child."
  ].join(" ");

// A line about the language itself, so non-English text gets a native voice.
const LANGUAGE_HINTS = [
  [/[\u067e\u0686\u0698\u06af\u06a9\u06cc]/, "The text is Persian (Farsi). Speak it like a native Tehrani Persian speaker, warm and colloquial in feeling, with correct Persian pronunciation and stress (not Arabic pronunciation)."],
  [/[\u0600-\u06ff]/, "The text is Arabic. Speak it like a native Arabic speaker with clear, correct pronunciation."],
  [/[\u0590-\u05ff]/, "The text is Hebrew. Speak it like a native Israeli Hebrew speaker."],
  [/[\u0400-\u04ff]/, "The text is in a Cyrillic-script language. Speak it like a native speaker."],
  [/[\u3040-\u30ff]/, "The text is Japanese. Speak it like a native Japanese speaker."],
  [/[\u4e00-\u9fff]/, "The text is Chinese. Speak it like a native Mandarin speaker with correct tones."],
  [/[\uac00-\ud7af]/, "The text is Korean. Speak it like a native Korean speaker."],
  [/[\u0900-\u097f]/, "The text is Hindi. Speak it like a native Hindi speaker."]
];
function instructionsFor(text) {
  const hit = LANGUAGE_HINTS.find(([re]) => re.test(text));
  return hit ? TTS_INSTRUCTIONS + " " + hit[1] : TTS_INSTRUCTIONS;
}

// Remove what a person wouldn't say out loud: emoji, links, source lists.
function prepareForSpeech(text) {
  return String(text || "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[*_#>`|]/g, "")
    .replace(/\s*[-–—]\s*/g, (m) => (/\s/.test(m) ? ", " : m))
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function extFromMimeType(mimeType) {
  if (!mimeType) return "webm";
  if (mimeType.includes("webm")) return "webm";
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "mp4";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  return "webm";
}

async function transcribeAudio(buffer, mimeType, language) {
  if (!client) {
    const err = new Error("Voice input needs a real OpenAI connection.");
    err.code = "NO_KEY";
    throw err;
  }
  const file = await toFile(buffer, `speech.${extFromMimeType(mimeType)}`, {
    type: mimeType || "audio/webm"
  });
  const result = await client.audio.transcriptions.create({
    file,
    model: TRANSCRIBE_MODEL,
    // Without this, Whisper auto-detects the spoken language from the audio
    // and can misfire on short or unclear clips — mis-transcribing ordinary
    // English speech as another language entirely (seen in testing: it
    // returned Arabic text for an English utterance). The rest of the app
    // (UI copy, index.html's lang="en", GPT's reply, TTS voice) is
    // English-only, so pin transcription to English rather than trusting
    // auto-detection.
    // The homepage passes the visitor's chosen language (17 Dec 2026), so
    // "speak in any of 10 languages" actually works there.
    language: language || process.env.TRANSCRIBE_LANGUAGE || "en"
  });
  return result.text;
}

async function synthesizeSpeech(text) {
  if (!client) {
    const err = new Error("Voice replies need a real OpenAI connection.");
    err.code = "NO_KEY";
    throw err;
  }
  let response;
  try {
    text = prepareForSpeech(text);
    const req = { model: TTS_MODEL, voice: TTS_VOICE, input: text, response_format: "mp3" };
    // Only the newer models accept speaking instructions.
    if (!/^tts-1/.test(TTS_MODEL)) req.instructions = instructionsFor(text);
    response = await client.audio.speech.create(req);
  } catch (err) {
    console.warn("[pwl7] TTS with", TTS_MODEL, "failed, falling back to", TTS_FALLBACK_MODEL + ":", err && err.message);
    response = await client.audio.speech.create({ model: TTS_FALLBACK_MODEL, voice: TTS_FALLBACK_VOICE, input: text, response_format: "mp3" });
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

function __setClientForTests(fake) { client = fake; }

module.exports = { transcribeAudio, synthesizeSpeech, isVoiceAvailable: hasRealKey, __setClientForTests, prepareForSpeech, instructionsFor };
