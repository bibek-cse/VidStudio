// Offline speech-to-text with Whisper (transformers.js). The model downloads once from Hugging Face,
// is stored in the browser cache, and afterwards runs fully offline on this device.
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3";

// Models are served from this site (/models, bundled at deploy time) and fall back to Hugging Face.
env.allowLocalModels = true;
env.localModelPath = new URL("./models/", self.location.href).href;
env.allowRemoteModels = true;
// The service worker owns the version-independent model cache.
env.useBrowserCache = false;

let asr = null, loaded = "";

self.onmessage = async ({ data }) => {
  if (!["run","prepare"].includes(data.type)) return;
  try {
    if (!asr || loaded !== data.model) {
      if(asr){await asr.dispose();asr=null;loaded=""}
      self.postMessage({ type: "status", text: "Loading model (first time downloads, then works offline)…" });
      asr = await pipeline("automatic-speech-recognition", data.model, {
        dtype: "q8",
        device: "wasm",
        progress_callback: p => {
          if (p.status === "progress" && p.total) self.postMessage({ type: "progress", file: p.file, pct: p.loaded / p.total });
        },
      });
      loaded = data.model;
    }
    if(data.type==="prepare"){self.postMessage({type:"done"});return}
    self.postMessage({ type: "status", text: "Listening… (runs on this device)" });
    const out = await asr(data.audio, {
      language: data.language || null,
      task: data.task || "transcribe",
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: "word",
    });
    self.postMessage({ type: "done", out });
  } catch (err) {
    self.postMessage({ type: "error", text: String(err && err.message || err) });
  }
};

