const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");
const {Readable} = require("stream");
require("dotenv").config({path:path.join(__dirname, "../.env")});

const app = express();
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-6.2-astra";
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID;
const ELEVENLABS_MODEL_ID = process.env.ELEVENLABS_MODEL_ID || "eleven_v3";
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "conversations.json");

if (!API_KEY) {
  console.warn("WARNING: OPENAI_API_KEY is not set. /api/chat will return a setup error.");
}
fs.mkdirSync(DATA_DIR, {recursive:true});

function readStore() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return {}; }
}
function writeStore(store) {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), {mode:0o600});
  fs.renameSync(temp, DATA_FILE);
}
function cleanId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{8,100}$/.test(value) ? value : null;
}

app.disable("x-powered-by");
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"20kb"}));
app.use("/api/", rateLimit({windowMs:60_000, limit:20, standardHeaders:true, legacyHeaders:false}));

app.get("/health", (_req,res) => res.json({ok:true, service:"She-1015 AI"}));

app.post("/api/tts", async (req,res) => {
  try {
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
    if (!text || text.length > 2500) return res.status(400).json({error:"Text must be between 1 and 2500 characters."});
    if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) {
      return res.status(503).json({error:"ElevenLabs is not configured. Add ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID to the backend environment."});
    }
    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(ELEVENLABS_VOICE_ID)}/stream?output_format=mp3_44100_128`, {
      method:"POST",
      headers:{"xi-api-key":ELEVENLABS_API_KEY,"Content-Type":"application/json","Accept":"audio/mpeg"},
      body:JSON.stringify({
        text,
        model_id:ELEVENLABS_MODEL_ID,
        voice_settings:{stability:0.48,similarity_boost:0.78,style:0.22,use_speaker_boost:true}
      })
    });
    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("ElevenLabs error:", upstream.status, detail.slice(0,500));
      return res.status(502).json({error:"ElevenLabs voice request failed. Check the voice ID, API key, account quota and model access."});
    }
    res.setHeader("Content-Type","audio/mpeg");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    console.error("TTS error:", err.message);
    if (!res.headersSent) res.status(500).json({error:"Unexpected voice service error."});
  }
});

app.post("/api/chat", async (req,res) => {
  try {
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";
    const sessionId = cleanId(req.body.sessionId);
    if (!sessionId) return res.status(400).json({error:"Invalid session ID."});
    if (!message || message.length > 4000) return res.status(400).json({error:"Message must be between 1 and 4000 characters."});
    if (!API_KEY) return res.status(503).json({error:"AI backend is not configured. Add OPENAI_API_KEY on the server."});

    const store = readStore();
    const history = Array.isArray(store[sessionId]) ? store[sessionId].slice(-16) : [];
    const input = history.concat([{role:"user", content:message}]);

    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method:"POST",
      headers:{
        "Authorization":"Bearer " + API_KEY,
        "Content-Type":"application/json"
      },
      body:JSON.stringify({
        model:MODEL,
        instructions:
          "You are She-1015 AI, a warm, thoughtful, emotionally-aware AI companion. Use a gentle, natural conversational style in Bangla or English, matching the user. You are an AI, not the person in the user’s photos, and must never claim to be that person or to reproduce their real voice. Do not claim to have real feelings, consciousness, or a body. Be kind without creating dependency or exclusivity. Never pressure the user to keep chatting. Keep answers clear and age-appropriate. Support the user, respect boundaries, and do not claim to remember facts unless they appear in the conversation context.",
        input
      })
    });

    const result = await upstream.json();
    if (!upstream.ok) {
      console.error("AI provider error:", upstream.status, result.error?.message || "unknown");
      return res.status(502).json({error:"AI provider request failed. Check server configuration and model access."});
    }
    const reply = (result.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n").trim();

    if (!reply) return res.status(502).json({error:"The AI returned an empty response."});

    store[sessionId] = input.concat([{role:"assistant", content:reply}]).slice(-20);
    writeStore(store);
    res.json({reply});
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({error:"Unexpected server error."});
  }
});

app.delete("/api/memory/:sessionId", (req,res) => {
  const sessionId = cleanId(req.params.sessionId);
  if (!sessionId) return res.status(400).json({error:"Invalid session ID."});
  const store = readStore();
  delete store[sessionId];
  writeStore(store);
  res.json({ok:true});
});

app.listen(PORT, () => console.log(`She-1015 AI backend listening on port ${PORT}`));
