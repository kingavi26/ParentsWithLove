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
    "Affect: the gentlest, kindest, calmest voice possible: a loving mother softly comforting someone she loves. A real person, not an AI, a narrator, a teacher or an expert.",
    "Humble, not authoritative: she has no authority and speaks as an equal, never as someone who knows better. Even sentences written as instructions (\"Get down to her eye level.\", \"Say: ...\") are spoken as soft, tentative invitations, as if she were adding \"maybe you could...\", with a gentle upward warmth, never as commands or confident statements. No firm stress on any word.",
    "Conversation, not reading: she is talking quietly one-on-one with a parent sitting right next to her, thinking of the words as she says them, like a calm phone call late at night. Natural, relaxed rhythm with the small rises and falls of real talk.",
    "Emotion: deep tenderness and compassion; she wants this parent to feel held, understood and not judged, and calmer after hearing her.",
    "Volume and energy: quiet, low energy and very soft, close to the microphone, almost hushed but still clear. Never projecting, announcing or presenting.",
    "Pacing: slow and unhurried, a little slower than normal speech, with soft, relaxed pauses between sentences. Sentence endings are light and warm, trailing off gently, never dropping hard or sounding final.",
    "Voice quality: soft, smooth and silky, flowing gently from word to word, with a warm smile in the voice.",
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
    console.warn("[pwl7] TTS with", TTS_MODEL, TTS_VOICE, "failed:", err && err.message);
    try {
      // Same model, softer voice that has always been available.
      response = await client.audio.speech.create({ model: "gpt-4o-mini-tts", voice: "shimmer", input: text, instructions: instructionsFor(text), response_format: "mp3" });
    } catch (err2) {
      console.warn("[pwl7] TTS falling back to", TTS_FALLBACK_MODEL + ":", err2 && err2.message);
      response = await client.audio.speech.create({ model: TTS_FALLBACK_MODEL, voice: TTS_FALLBACK_VOICE, input: text, response_format: "mp3", speed: 0.9 });
    }
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

function __setClientForTests(fake) { client = fake; }

// Which voice is in use (names only, no secrets), so we can check what's live.
const ttsInfo = { model: TTS_MODEL, voice: TTS_VOICE, customInstructions: Boolean(process.env.TTS_INSTRUCTIONS) };

module.exports = { ttsInfo, transcribeAudio, synthesizeSpeech, isVoiceAvailable: hasRealKey, __setClientForTests, prepareForSpeech, instructionsFor };
