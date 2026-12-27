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
const TTS_MODEL = process.env.TTS_MODEL || "gpt-4o-mini-tts";
const TTS_VOICE = process.env.TTS_VOICE || "coral";
const TTS_FALLBACK_MODEL = "tts-1";
const TTS_FALLBACK_VOICE = "nova";
const TTS_INSTRUCTIONS =
  process.env.TTS_INSTRUCTIONS ||
  "Speak as a warm, calm, loving parenting coach talking to a tired parent. Gentle, reassuring and natural, at an unhurried conversational pace, with soft pauses between sentences. Never robotic or overly cheerful. Speak the text in its own language with natural, native pronunciation. When reading words a parent could say to their child, say them softly and kindly.";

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
    const req = { model: TTS_MODEL, voice: TTS_VOICE, input: text, response_format: "mp3" };
    // Only the newer models accept speaking instructions.
    if (!/^tts-1/.test(TTS_MODEL)) req.instructions = TTS_INSTRUCTIONS;
    response = await client.audio.speech.create(req);
  } catch (err) {
    console.warn("[pwl7] TTS with", TTS_MODEL, "failed, falling back to", TTS_FALLBACK_MODEL + ":", err && err.message);
    response = await client.audio.speech.create({ model: TTS_FALLBACK_MODEL, voice: TTS_FALLBACK_VOICE, input: text, response_format: "mp3" });
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

function __setClientForTests(fake) { client = fake; }

module.exports = { transcribeAudio, synthesizeSpeech, isVoiceAvailable: hasRealKey, __setClientForTests };
