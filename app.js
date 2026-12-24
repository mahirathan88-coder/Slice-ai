```javascript
const BACKEND_URL = "https://slice-ai-backend.mahirathan88.workers.dev";

// ELEMENTS
const authScreen = document.querySelector("#auth-screen");
const chatScreen = document.querySelector("#chat-screen");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const authStatus = document.querySelector("#auth-status");

const messages = document.querySelector("#messages");
const input = document.querySelector("#message-input");
const welcomeArea = document.querySelector("#welcome-area");

const memoryForm = document.querySelector("#memory-form");
const memoryInput = document.querySelector("#memory-input");
const memoryList = document.querySelector("#memory-list");
const memoryStatus = document.querySelector("#memory-status");

const sidebar = document.querySelector("#sidebar");
const historyList = document.querySelector("#history-list");
const chatPage = document.querySelector("#chat-page");
const memoryPage = document.querySelector("#memory-page");
const voicePage = document.querySelector("#voice-page");
const pageTitle = document.querySelector("#page-title");

// VOICE ELEMENTS
const voiceButton = document.querySelector("#voice-button");
const voiceStatus = document.querySelector("#voice-status");
const stopSpeakingButton = document.querySelector("#stop-speaking-button");

const voiceSelect = document.querySelector("#voice-select");
const voiceSpeed = document.querySelector("#voice-speed");
const voicePitch = document.querySelector("#voice-pitch");
const autoSpeak = document.querySelector("#auto-speak");

// AUTHENTICATION STATE
let token = localStorage.getItem("slice_token");
let currentUser = JSON.parse(
  localStorage.getItem("slice_user") || "null"
);

let chats = [];
let currentChatId = null;
let busy = false;

// VOICE STATE
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;
let voiceModeEnabled = false;
let isSpeaking = false;
let availableVoices = [];

// VOICE MODE BUTTON
const voiceModeButton = document.createElement("button");

voiceModeButton.type = "button";
voiceModeButton.id = "voice-mode-button";
voiceModeButton.textContent = "🎙️ Voice Mode";

voiceModeButton.style.cssText = `
  display: block;
  margin: 0 auto 12px;
  padding: 12px 22px;
  border-radius: 14px;
  border: 1px solid #52658a;
  background: #172746;
  color: white;
  font-size: 14px;
  cursor: pointer;
`;

const composer = document.querySelector("#chat-form");

if (composer && composer.parentElement) {
  composer.parentElement.insertBefore(
    voiceModeButton,
    composer
  );
}

// VOICE INPUT
if (SpeechRecognition) {
  recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;

    if (voiceButton) {
      voiceButton.textContent = "🔴";
      voiceButton.title = "Stop listening";
    }

    if (voiceModeEnabled) {
      voiceModeButton.textContent = "⏹ Stop Voice Mode";

      if (voiceStatus) {
        voiceStatus.textContent = "SLICE is listening...";
      }
    } else if (voiceStatus) {
      voiceStatus.textContent = "Listening... Speak now!";
    }
  };

  recognition.onresult = event => {
    const transcript =
      event.results[0][0].transcript.trim();

    if (!transcript) return;

    if (voiceModeEnabled) {
      if (voiceStatus) {
        voiceStatus.textContent = "You said: " + transcript;
      }

      send(transcript);
    } else {
      input.value = transcript;

      if (voiceStatus) {
        voiceStatus.textContent =
          "Speech converted to text. Press Send!";
      }

      input.focus();
    }
  };

  recognition.onerror = event => {
    const errors = {
      "not-allowed":
        "Microphone permission denied. Allow microphone access.",
      "no-speech":
        "No speech detected. Please try again.",
      "audio-capture":
        "No microphone was detected.",
      "network":
        "Network error. Please try again."
    };

    if (voiceStatus) {
      voiceStatus.textContent =
        errors[event.error] || "Voice input error.";
    }

    if (event.error === "not-allowed") {
      stopVoiceMode();
    }
  };

  recognition.onend = () => {
    isListening = false;

    if (voiceButton) {
      voiceButton.textContent = "🎙️";
      voiceButton.title = "Speak to SLICE";
    }

    if (voiceModeEnabled && !busy && !isSpeaking) {
      // Wait until speech recognition has completely stopped.
      setTimeout(() => {
        startVoiceListening();
      }, 500);
    }
  };

} else {
  if (voiceButton) {
    voiceButton.disabled = true;
  }

  if (voiceStatus) {
    voiceStatus.textContent =
      "Voice input is not supported. Try Google Chrome.";
  }
}

// NORMAL MICROPHONE BUTTON
if (voiceButton && recognition) {
  voiceButton.addEventListener("click", () => {
    if (busy) return;

    if (voiceModeEnabled) {
      stopVoiceMode();
      return;
    }

    if (isListening) {
      recognition.stop();
      return;
    }

    try {
      recognition.start();
    } catch (error) {
      if (voiceStatus) {
        voiceStatus.textContent =
          "Could not start microphone. Try again.";
      }
    }
  });
}

// VOICE OUTPUT
function loadVoices() {
  if (!("speechSynthesis" in window)) return;

  availableVoices = window.speechSynthesis.getVoices();

  if (!voiceSelect) return;

  const previousVoice = voiceSelect.value;

  voiceSelect.replaceChildren();

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Default voice";

  voiceSelect.append(defaultOption);

  availableVoices.forEach((voice, index) => {
    const option = document.createElement("option");

    option.value = String(index);
    option.textContent =
      voice.name + " (" + voice.lang + ")";

    voiceSelect.append(option);
  });

  if (
    previousVoice !== "" &&
    Number(previousVoice) < availableVoices.length
  ) {
    voiceSelect.value = previousVoice;
  }
}

if ("speechSynthesis" in window) {
  loadVoices();

  window.speechSynthesis.onvoiceschanged = loadVoices;
}

// SPEAK TEXT
function speakText(text) {
  if (!("speechSynthesis" in window)) {
    if (voiceStatus) {
      voiceStatus.textContent =
        "Voice output is not supported in this browser.";
    }
    return;
  }

  if (
    autoSpeak &&
    !autoSpeak.checked &&
    !voiceModeEnabled
  ) {
    return;
  }

  window.speechSynthesis.cancel();

  const cleanText = String(text || "")
    .replace(/```[\s\S]*?```/g, "Code block omitted.")
    .replace(/https?:\/\/\S+/g, "link")
    .replace(/[#*`_]/g, "")
    .replace(/\n+/g, ". ");

  if (!cleanText.trim()) return;

  const speech = new SpeechSynthesisUtterance(cleanText);

  speech.lang = "en-IN";
  speech.rate = Number(voiceSpeed?.value || 1);
  speech.pitch = Number(voicePitch?.value || 1);

  if (voiceSelect && voiceSelect.value !== "") {
    const selectedVoice =
      availableVoices[Number(voiceSelect.value)];

    if (selectedVoice) {
      speech.voice = selectedVoice;
      speech.lang = selectedVoice.lang;
    }
  }

  speech.onstart = () => {
    isSpeaking = true;

    if (voiceModeEnabled && voiceStatus) {
      voiceStatus.textContent = "SLICE is speaking...";
    }
  };

  speech.onend = () => {
    isSpeaking = false;

    if (voiceModeEnabled) {
      if (voiceStatus) {
        voiceStatus.textContent =
          "Listening for your next question...";
      }

      setTimeout(() => {
        startVoiceListening();
      }, 500);
    }
  };

  speech.onerror = () => {
    isSpeaking = false;

    if (voiceModeEnabled) {
      if (voiceStatus) {
        voiceStatus.textContent =
          "Speech playback failed. Trying to listen again...";
      }

      setTimeout(() => {
        startVoiceListening();
      }, 1000);
    }
  };

  isSpeaking = true;
  window.speechSynthesis.speak(speech);
}

// STOP SPEAKING
function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  isSpeaking = false;
}

// START VOICE LISTENING
function startVoiceListening() {
  if (
    !recognition ||
    !voiceModeEnabled ||
    busy ||
    isSpeaking ||
    isListening
  ) {
    return;
  }

  try {
    recognition.start();
  } catch (error) {
    console.log("Could not start voice recognition:", error);
  }
}

// START VOICE MODE
function startVoiceMode() {
  if (!recognition) {
    if (voiceStatus) {
      voiceStatus.textContent =
        "Voice recognition is unavailable in this browser.";
    }
    return;
  }

  if (!("speechSynthesis" in window)) {
    if (voiceStatus) {
      voiceStatus.textContent =
        "Voice output is unavailable in this browser.";
    }
    return;
  }

  voiceModeEnabled = true;

  voiceModeButton.textContent = "⏹ Stop Voice Mode";

  if (voiceStatus) {
    voiceStatus.textContent =
      "Starting SLICE Voice Mode...";
  }

  startVoiceListening();
}

// STOP VOICE MODE
function stopVoiceMode() {
  voiceModeEnabled = false;

  if (recognition && isListening) {
    recognition.stop();
  }

  stopSpeaking();

  voiceModeButton.textContent = "🎙️ Voice Mode";

  if (voiceStatus) {
    voiceStatus.textContent = "Voice Mode stopped.";
  }
}

// VOICE MODE BUTTON
voiceModeButton.addEventListener("click", () => {
  if (voiceModeEnabled) {
    stopVoiceMode();
  } else {
    startVoiceMode();
  }
});

// STOP SPEAKING BUTTON
if (stopSpeakingButton) {
  stopSpeakingButton.addEventListener("click", () => {
    stopSpeaking();

    if (voiceStatus) {
      voiceStatus.textContent = "SLICE stopped speaking.";
    }
  });
}

// MARKDOWN FORMATTING
function renderFormattedText(text) {
  text = String(text || "").replace(/\\([*#`])/g, "$1");

  const container = document.createElement("div");
  container.className = "formatted-response";

  const lines = text.split("\n");

  let paragraph = [];
  let list = null;
  let listType = null;
  let codeBlock = false;
  let codeLines = [];
  let codeLanguage = "";

  function appendInline(text, parent) {
    const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
      parent.append(
        document.createTextNode(
          text.slice(lastIndex, match.index)
        )
      );

      const token = match[0];
      let element;

      if (token.startsWith("**")) {
        element = document.createElement("strong");
        element.textContent = token.slice(2, -2);
      } else if (token.startsWith("*")) {
        element = document.createElement("em");
        element.textContent = token.slice(1, -1);
      } else {
        element = document.createElement("code");
        element.textContent = token.slice(1, -1);
      }

      parent.append(element);
      lastIndex = pattern.lastIndex;
    }

    parent.append(
      document.createTextNode(text.slice(lastIndex))
    );
  }

  function flushParagraph() {
    if (!paragraph.length) return;

    const p = document.createElement("p");

    appendInline(paragraph.join(" "), p);

    container.append(p);
    paragraph = [];
  }

  function flushList() {
    if (!list) return;

    container.append(list);

    list = null;
    listType = null;
  }

  function flushCode() {
    const pre = document.createElement("pre");
    const code = document.createElement("code");

    if (codeLanguage) {
      code.className = "language-" + codeLanguage;
    }

    code.textContent = codeLines.join("\n");

    const copyButton = document.createElement("button");

    copyButton.type = "button";
    copyButton.className = "copy-code-button";
    copyButton.textContent = "Copy";
    copyButton.setAttribute("aria-label", "Copy code");

    copyButton.addEventListener("click", async () => {
      const codeText = code.textContent;

      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(codeText);
        } else {
          const temporary =
            document.createElement("textarea");

          temporary.value = codeText;
          temporary.style.position = "fixed";
          temporary.style.opacity = "0";

          document.body.append(temporary);
          temporary.select();

          const copied = document.execCommand("copy");

          temporary.remove();

          if (!copied) {
            throw new Error("Copy failed");
          }
        }

        copyButton.textContent = "Copied!";

        setTimeout(() => {
          copyButton.textContent = "Copy";
        }, 1800);

      } catch (error) {
        copyButton.textContent = "Failed";

        setTimeout(() => {
          copyButton.textContent = "Copy";
        }, 1800);
      }
    });

    pre.append(copyButton, code);
    container.append(pre);

    codeLines = [];
    codeLanguage = "";
  }

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      flushParagraph();
      flushList();

      if (codeBlock) {
        flushCode();
      } else {
        codeLanguage =
          line.trim().slice(3).trim().split(/\s+/)[0] || "";
      }

      codeBlock = !codeBlock;
      continue;
    }

    if (codeBlock) {
      codeLines.push(line);
      continue;
    }

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);

    if (heading) {
      flushParagraph();
      flushList();

      const h = document.createElement(
        "h" + heading[1].length
      );

      appendInline(heading[2], h);
      container.append(h);
      continue;
    }

    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (bullet || numbered) {
      flushParagraph();

      const type = bullet ? "ul" : "ol";

      if (list && listType !== type) {
        flushList();
      }

      if (!list) {
        list = document.createElement(type);
        listType = type;
      }

      const li = document.createElement("li");

      appendInline(
        (bullet || numbered)[1],
       
