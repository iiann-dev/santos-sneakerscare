/**
 * Word-level timing of the delivered VO take, via the Whisper API.
 *
 * Why this exists: an energy envelope only says WHERE speech happens, never WHICH word is
 * at which second. Cues placed from an envelope drift against the voice. This script asks
 * the API for word-level timestamps so every on-screen word can be placed on the word.
 *
 * Key handling: read from a local env file (default ~/.hermes/.env), never printed, never
 * committed (out/ is gitignored). For CI, pass the same name as a GitHub Secret.
 *
 * Run: node scripts/vo-words-api.mjs [provider]
 *      provider: groq (default) | openai
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PROVIDERS = {
  groq: {
    envFile: path.join(os.homedir(), ".hermes/.env"),
    keyName: "GROQ_API_KEY",
    url: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3",
  },
  openai: {
    envFile: path.join(os.homedir(), ".hermes/.env"),
    keyName: "OPENAI_API_KEY",
    url: "https://api.openai.com/v1/audio/transcriptions",
    model: "whisper-1",
  },
};

const providerName = process.argv[2] ?? "groq";
const provider = PROVIDERS[providerName];
if (!provider) {
  console.error(`unknown provider ${providerName}; use groq or openai`);
  process.exit(2);
}

/** Read one KEY=value line from an env file without ever echoing the value. */
const readKey = () => {
  if (process.env[provider.keyName]) return process.env[provider.keyName];
  const file = process.env.VO_ENV_FILE ?? provider.envFile;
  if (!fs.existsSync(file)) return null;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(new RegExp(`^\\s*(?:export\\s+)?${provider.keyName}\\s*=\\s*(.*)$`));
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return null;
};

const key = readKey();
if (!key) {
  console.error(`${provider.keyName} not found (looked in ${provider.envFile} and the environment)`);
  process.exit(3);
}
console.log(`${provider.keyName}: found (${key.length} chars, value not shown)`);

const VO = path.join(process.cwd(), "public/audio/vo.mp3");
if (!fs.existsSync(VO)) {
  console.error(`missing ${VO}`);
  process.exit(4);
}

const form = new FormData();
form.append("file", new Blob([fs.readFileSync(VO)], { type: "audio/mpeg" }), "vo.mp3");
form.append("model", provider.model);
form.append("language", "id");
form.append("response_format", "verbose_json");
form.append("timestamp_granularities[]", "word");
form.append("timestamp_granularities[]", "segment");

console.log(`posting ${(fs.statSync(VO).size / 1024).toFixed(0)} kB to ${provider.model} ...`);
const res = await fetch(provider.url, {
  method: "POST",
  headers: { Authorization: `Bearer ${key}` },
  body: form,
});
if (!res.ok) {
  console.error(`API error ${res.status}: ${(await res.text()).slice(0, 400)}`);
  process.exit(5);
}
const data = await res.json();

const words = (data.words ?? []).map((w) => ({
  text: w.word ?? w.text,
  start: +Number(w.start).toFixed(3),
  end: +Number(w.end).toFixed(3),
}));
const out = {
  source: "public/audio/vo.mp3",
  provider: providerName,
  model: provider.model,
  language: data.language ?? "id",
  duration: data.duration,
  text: data.text,
  segments: (data.segments ?? []).map((s) => ({
    from: +Number(s.start).toFixed(3),
    to: +Number(s.end).toFixed(3),
    text: (s.text ?? "").trim(),
  })),
  words,
};
fs.mkdirSync(path.join(process.cwd(), "out"), { recursive: true });
fs.writeFileSync(path.join(process.cwd(), "out/vo-words.json"), JSON.stringify(out, null, 1));

console.log(`\nduration ${data.duration}s, ${words.length} words\n`);
console.log("segments:");
for (const s of out.segments) console.log(`  ${s.from.toFixed(2)} - ${s.to.toFixed(2)}  ${s.text}`);
console.log("\nwords:");
for (const w of words) console.log(`  ${w.start.toFixed(2)} - ${w.end.toFixed(2)}  ${w.text}`);
