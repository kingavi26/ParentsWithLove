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
// 26 Dec (later): coral sounded a bit authoritative; shimmer was softer but
// still "not kind enough". marin is OpenAI's most natural voice; if it's
// unavailable we try shimmer, then tts-1/nova.
// Later still: marin's pace and sound were good; trying "sage", a calmer,
// warmer female voice, with marin as the first fallback. sage came out too
// quiet, so back to marin (good pace and sound) with the warm description.
const TTS_MODEL = process.env.TTS_MODEL || "gpt-4o-mini-tts";
const TTS_VOICE = process.env.TTS_VOICE || "marin";
const TTS_FALLBACK_MODEL = "tts-1";
const TTS_FALLBACK_VOICE = "nova";
// How the voice should sound (Shahrokh, 26 Dec: "like a real, caring person,
// not robotic, not AI; parents should feel calm hearing it; correct
// pronunciation; the same in every language, English too").
const TTS_INSTRUCTIONS =
  process.env.TTS_INSTRUCTIONS ||
  [
    "Warmth above everything: every single word should feel like a warm hug. Voice Affect: the most motherly, warmest, calmest, most soothing and kindest voice in the world: deeply calm, tender, loving and full of a mother's warmth, like a kind mother softly comforting her own grown child who is having a hard day. Pure warmth and kindness in every word.",
    "Tone: gentle, soothing, reassuring and humble; a caring friend sitting close, speaking from the heart. She speaks as an equal; suggestions are soft, loving invitations (\"maybe you could...\"), with no firmness at all.",
    "Emotion: deep motherly love, warmth and compassion, like a mother holding her child's hand and saying \"it's okay, I'm here\"; a warm, tender smile you can hear in every sentence; calm and unhurried. The parent should feel loved, understood and calm.",
    "Delivery: a natural, relaxed conversation, not reading; a clear, full, normal speaking volume that is easy to hear (gentle in tone, never quiet or whispery); gentle, relaxed pauses; sentence endings that soften and trail off warmly.",
    "Pronunciation: speak as a native speaker of the text's language, with a natural, standard accent and every word pronounced correctly and clearly. Never use an English accent for another language.",
    "Words a parent could say to their child (often in quotes) are said lovingly and warmly, as if to the child, at the same clear volume."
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
    console.warn("[pwl7] TTS with", TTS_MODEL, TTS_VOICE, "failed:", err && err.message);
    try {
      // Same model, a soft voice that has always been available.
      response = await client.audio.speech.create({ model: "gpt-4o-mini-tts", voice: "shimmer", input: text, instructions: instructionsFor(text), response_format: "mp3" });
    } catch (err2) {
      console.warn("[pwl7] TTS falling back to", TTS_FALLBACK_MODEL + ":", err2 && err2.message);
      response = await client.audio.speech.create({ model: TTS_FALLBACK_MODEL, voice: TTS_FALLBACK_VOICE, input: text, response_format: "mp3" });
    }
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

function __setClientForTests(fake) { client = fake; }

// Which voice is in use (names only, no secrets), so we can check what's live.
const ttsInfo = { model: TTS_MODEL, voice: TTS_VOICE, customInstructions: Boolean(process.env.TTS_INSTRUCTIONS) };

module.exports = { ttsInfo, transcribeAudio, synthesizeSpeech, isVoiceAvailable: hasRealKey, __setClientForTests, prepareForSpeech, instructionsFor };
