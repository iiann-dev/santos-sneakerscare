/**
 * Word-level timing of the delivered VO take, so visual cues can be placed on the words
 * instead of on an energy envelope.
 *
 * whisper.cpp runs locally (no API key). It needs 16 kHz mono WAV input, so the mp3 is
 * converted first. Output: out/vo-words.json plus a printed table.
 *
 * Run: node scripts/vo-words.mjs [model]   (default model: small)
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  downloadWhisperModel,
  installWhisperCpp,
  transcribe,
} from "@remotion/install-whisper-cpp";

const WHISPER_CPP_VERSION = "1.5.5";
const model = process.argv[2] ?? "small";
const to = path.join(process.cwd(), "whisper.cpp");
const VO_MP3 = path.join(process.cwd(), "public/audio/vo.mp3");
const WAV = path.join(to, "vo16k.wav");

fs.mkdirSync(path.join(process.cwd(), "out"), { recursive: true });
fs.mkdirSync(to, { recursive: true });

if (!fs.existsSync(path.join(to, "whisper-cli"))) {
  console.log(`installing whisper.cpp ${WHISPER_CPP_VERSION} into ${to} ...`);
  await installWhisperCpp({ to, version: WHISPER_CPP_VERSION });
}

const modelFile = path.join(to, `ggml-${model}.bin`);
if (!fs.existsSync(modelFile)) {
  console.log(`downloading model ${model} ...`);
  await downloadWhisperModel({ model, folder: to });
}

// whisper.cpp only accepts 16 kHz mono WAV
if (!fs.existsSync(WAV)) {
  console.log("converting the VO to 16 kHz mono wav ...");
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", VO_MP3, "-ar", "16000", "-ac", "1",
    "-c:a", "pcm_s16le", WAV]);
}

console.log(`transcribing with ${model}, token-level timestamps ...`);
const result = await transcribe({
  model,
  whisperPath: to,
  whisperCppVersion: WHISPER_CPP_VERSION,
  fileName: "vo16k.wav",
  tokenLevelTimestamps: true,
  language: "id",
});

// group tokens into words: whisper emits sub-word pieces, a new word starts with a space
const words = [];
let current = null;
for (const seg of result.transcription ?? []) {
  for (const t of seg.tokens ?? []) {
    const text = t.text ?? "";
    const startsWord = text.startsWith(" ") || current === null;
    if (startsWord && current) {
      words.push(current);
      current = null;
    }
    if (!current) {
      current = { text: text.replace(/^\s+/, ""), fromMs: t.offsets.from, toMs: t.offsets.to, p: t.p ?? 0 };
    } else {
      current.text += text;
      current.toMs = t.offsets.to;
      current.p = Math.min(current.p, t.p ?? 1);
    }
  }
  if (current) {
    words.push(current);
    current = null;
  }
}
// drop whisper's non-speech markers like [_BEG_], [BLANK_AUDIO], (music)
const cleaned = words
  .map((w) => ({ ...w, text: w.text.trim() }))
  .filter((w) => w.text.length > 0 && !/^[[(<].*[\]>)]$/.test(w.text));

const out = {
  source: "public/audio/vo.mp3",
  model,
  language: "id",
  generatedBy: "scripts/vo-words.mjs",
  segments: (result.transcription ?? []).map((s) => ({
    from: +(s.offsets.from / 1000).toFixed(3),
    to: +(s.offsets.to / 1000).toFixed(3),
    text: s.text.trim(),
  })),
  words: cleaned.map((w) => ({
    text: w.text,
    start: +(w.fromMs / 1000).toFixed(3),
    end: +(w.toMs / 1000).toFixed(3),
    confidence: +(1 - w.p).toFixed(3),
  })),
};
fs.writeFileSync(path.join(process.cwd(), "out/vo-words.json"), JSON.stringify(out, null, 1));

console.log("\nsegments:");
for (const s of out.segments) console.log(`  ${s.from.toFixed(2)} - ${s.to.toFixed(2)}  ${s.text}`);
console.log(`\nwords: ${out.words.length}`);
console.log("first 40 words (start - end  text):");
for (const w of out.words.slice(0, 40)) {
  console.log(`  ${w.start.toFixed(2)} - ${w.end.toFixed(2)}  ${w.text}`);
}
