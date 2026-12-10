(() => {
  const $ = id => document.getElementById(id);
  const chat = $("chat"), input = $("message"), voiceBtn = $("voiceBtn");
  const config = window.NOVA_CONFIG || {};
  const apiBase = (config.API_BASE_URL || "").replace(/\/+$/, "");
  const sessionKey = "she1015_session_id";
  let sessionId = localStorage.getItem(sessionKey);
  if (!sessionId) {
    sessionId = (crypto.randomUUID ? crypto.randomUUID() : "she1015-" + Date.now() + "-" + Math.random().toString(16).slice(2));
    localStorage.setItem(sessionKey, sessionId);
  }
  let speakReplies = true, recognition = null, busy = false, currentAudio = null;

  function addBubble(text, who) {
    const node = document.createElement("div");
    node.className = "bubble " + who;
    const sender = document.createElement("span");
    sender.className = "sender";
    sender.textContent = who === "ai" ? "SHE-1015 AI" : "YOU";
    node.appendChild(sender);
    node.appendChild(document.createTextNode(text));
    chat.appendChild(node);
    chat.scrollTop = chat.scrollHeight;
    return node;
  }

  function setStatus(text) { $("voiceStatus").textContent = text; }

  async function speak(text) {
    if (!speakReplies) return;
    if (!apiBase || apiBase.includes("YOUR-BACKEND-DOMAIN")) {
      setStatus("Voice server not connected yet");
      return;
    }
    try {
      if (currentAudio) { currentAudio.pause(); currentAudio = null; }
      setStatus("Preparing natural AI voice…");
      const response = await fetch(apiBase + "/api/tts", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({text})
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Voice service unavailable");
      }
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      currentAudio = new Audio(audioUrl);
      currentAudio.onended = () => { URL.revokeObjectURL(audioUrl); currentAudio = null; setStatus("ElevenLabs female voice ready"); };
      currentAudio.onerror = () => { URL.revokeObjectURL(audioUrl); currentAudio = null; setStatus("Could not play generated voice"); };
      await currentAudio.play();
      setStatus("Speaking · ElevenLabs Neural Voice");
    } catch (err) {
      setStatus("Voice setup needed: " + err.message);
      // Local device voice is only a fallback if the hosted neural voice is not configured.
      if ("speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = /[\u0980-\u09FF]/.test(text) ? "bn-BD" : "en-US";
        utterance.rate = 0.94;
        utterance.pitch = 1.06;
        speechSynthesis.cancel();
        speechSynthesis.speak(utterance);
      }
    }
  }

  async function askNOVA(message) {
    if (!apiBase || apiBase.includes("YOUR-BACKEND-DOMAIN")) {
      throw new Error("Backend is not configured yet. Set API_BASE_URL in public/config.js.");
    }
    const response = await fetch(apiBase + "/api/chat", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({message, sessionId})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The AI service could not respond.");
    return data.reply;
  }

  async function sendMessage(text) {
    const message = (text || input.value).trim();
    if (!message || busy) return;
    input.value = "";
    addBubble(message, "user");
    busy = true;
    $("sendBtn").disabled = true;
    $("mood").textContent = "THINKING";
    const pending = addBubble("One moment…", "ai");
    try {
      const reply = await askNOVA(message);
      pending.remove();
      addBubble(reply, "ai");
      $("mood").textContent = "CALM · FRIENDLY";
      speak(reply);
    } catch (err) {
      pending.remove();
      addBubble("I couldn't connect just now. " + err.message, "ai");
      $("mood").textContent = "CONNECTION NEEDED";
    } finally {
      busy = false;
      $("sendBtn").disabled = false;
      chat.scrollTop = chat.scrollHeight;
    }
  }

  $("composer").addEventListener("submit", e => {
    e.preventDefault();
    sendMessage();
  });

  $("speakBtn").addEventListener("click", () => {
    speakReplies = !speakReplies;
    $("speakBtn").classList.toggle("active", speakReplies);
    setStatus(speakReplies ? "Spoken replies on" : "Spoken replies off");
    if (!speakReplies) { if (currentAudio) { currentAudio.pause(); currentAudio = null; } if (window.speechSynthesis) speechSynthesis.cancel(); }
  });
  $("speakBtn").classList.add("active");

  $("clearBtn").addEventListener("click", async () => {
    if (!confirm("Clear this conversation from NOVA's saved memory?")) return;
    try {
      if (apiBase && !apiBase.includes("YOUR-BACKEND-DOMAIN")) {
        await fetch(apiBase + "/api/memory/" + encodeURIComponent(sessionId), {method:"DELETE"});
      }
      chat.replaceChildren();
      addBubble("Conversation cleared. We can start fresh. ✨", "ai");
    } catch (_) {
      addBubble("I couldn't clear the server history. Please try again.", "ai");
    }
  });

  function setupVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus("Voice input isn't supported in this WebView. Use your keyboard mic.");
      return;
    }
    recognition = new SR();
    recognition.lang = "bn-BD";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => { voiceBtn.classList.add("active"); setStatus("Listening…"); };
    recognition.onend = () => { voiceBtn.classList.remove("active"); setStatus("Voice ready"); };
    recognition.onerror = e => setStatus("Voice error: " + e.error);
    recognition.onresult = e => {
      const spoken = e.results[0][0].transcript;
      input.value = spoken;
      sendMessage(spoken);
    };
    voiceBtn.addEventListener("click", () => {
      try { recognition.start(); } catch (_) { recognition.stop(); }
    });
  }
  setupVoice();
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {};
})();
