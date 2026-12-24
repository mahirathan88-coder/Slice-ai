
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

if (stopSpeakingButton) {
  stopSpeakingButton.addEventListener("click", () => {
    stopSpeaking();

    if (voiceStatus) {
      voiceStatus.textContent = "SLICE stopped speaking.";
    }
  });
}

let token = localStorage.getItem("slice_token");
let currentUser = JSON.parse(localStorage.getItem("slice_user") || "null");

let chats = [];
let currentChatId = null;
let busy = false;

// VOICE INPUT

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;

if (voiceButton && voiceStatus) {
  if (!SpeechRecognition) {
    voiceButton.disabled = true;
    voiceStatus.textContent =
      "Voice input is not supported in this browser. Try Chrome.";
  } else {
    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      isListening = true;
      voiceButton.textContent = "🔴";
      voiceButton.title = "Stop listening";
      voiceStatus.textContent = "Listening... Speak now!";
    };

    recognition.onresult = event => {
      const transcript = event.results[0][0].transcript;
      input.value = transcript;
      voiceStatus.textContent =
        "Speech converted to text. Press Send!";
      input.focus();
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

      voiceStatus.textContent =
        errors[event.error] || "Voice input error. Please try again.";
    };

    recognition.onend = () => {
      isListening = false;
      voiceButton.textContent = "🎙️";
      voiceButton.title = "Speak to SLICE";
    };

    voiceButton.addEventListener("click", () => {
      if (busy) return;

      if (isListening) {
        recognition.stop();
        return;
      }

      voiceStatus.textContent = "Starting microphone...";

      try {
        recognition.start();
      } catch (error) {
        voiceStatus.textContent =
          "Could not start microphone. Please try again.";
      }
    });
  }
}

// VOICE OUTPUT AND SETTINGS

const voiceSelect = document.querySelector("#voice-select");
const voiceSpeed = document.querySelector("#voice-speed");
const voicePitch = document.querySelector("#voice-pitch");
const autoSpeak = document.querySelector("#auto-speak");

let availableVoices = [];

function loadVoices() {
  if (!("speechSynthesis" in window) || !voiceSelect) return;

  availableVoices = window.speechSynthesis.getVoices();

  const previousVoice = voiceSelect.value;

  voiceSelect.replaceChildren();

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Default voice";
  voiceSelect.append(defaultOption);

  availableVoices.forEach((voice, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = voice.name + " (" + voice.lang + ")";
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

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    if (voiceStatus) {
      voiceStatus.textContent =
        "Voice output is not supported in this browser.";
    }
    return;
  }

  if (autoSpeak && !autoSpeak.checked) return;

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

  window.speechSynthesis.speak(speech);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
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
        document.createTextNode(text.slice(lastIndex, match.index))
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

    parent.append(document.createTextNode(text.slice(lastIndex)));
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
          const temporary = document.createElement("textarea");
          temporary.value = codeText;
          temporary.style.position = "fixed";
          temporary.style.opacity = "0";

          document.body.append(temporary);
          temporary.select();

          const copied = document.execCommand("copy");
          temporary.remove();

          if (!copied) throw new Error("Copy failed");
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

      const h = document.createElement("h" + heading[1].length);
      appendInline(heading[2], h);
      container.append(h);
      continue;
    }

    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (bullet || numbered) {
      flushParagraph();

      const type = bullet ? "ul" : "ol";

      if (list && listType !== type) flushList();

      if (!list) {
        list = document.createElement(type);
        listType = type;
      }

      const li = document.createElement("li");
      appendInline((bullet || numbered)[1], li);
      list.append(li);
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  flushParagraph();
  flushList();

  if (codeBlock) flushCode();

  return container;
}

// BACKEND API

async function api(data, authenticated = false) {
  const headers = {
    "Content-Type": "application/json"
  };

  if (authenticated && token) {
    headers.Authorization = "Bearer " + token;
  }

  const response = await fetch(BACKEND_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(data)
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid server response.");
  }

  if (!response.ok) {
    throw new Error(result.error || "Request failed.");
  }

  return result;
}

// AUTHENTICATION

function showAuth() {
  authScreen.hidden = false;
  chatScreen.hidden = true;
}

function showWorkspace() {
  authScreen.hidden = true;
  chatScreen.hidden = false;

  document.querySelector("#account-name").textContent =
    currentUser?.name || "My account";

  showChatPage();
}

function saveLogin(result) {
  token = result.token;
  currentUser = result.user;

  localStorage.setItem("slice_token", token);
  localStorage.setItem("slice_user", JSON.stringify(currentUser));

  authStatus.textContent = "";

  loadChats();
  showWorkspace();
  loadMemories();
}

document.querySelector("#show-login").addEventListener("click", () => {
  loginForm.hidden = false;
  registerForm.hidden = true;
  authStatus.textContent = "";
});

document.querySelector("#show-register").addEventListener("click", () => {
  loginForm.hidden = true;
  registerForm.hidden = false;
  authStatus.textContent = "";
});

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  authStatus.textContent = "Logging in...";

  try {
    const result = await api({
      action: "login",
      email: document.querySelector("#login-email").value,
      password: document.querySelector("#login-password").value
    });

    saveLogin(result);
    loginForm.reset();
  } catch (error) {
    authStatus.textContent = error.message;
  }
});

registerForm.addEventListener("submit", async event => {
  event.preventDefault();
  authStatus.textContent = "Creating account...";

  try {
    const result = await api({
      action: "register",
      name: document.querySelector("#register-name").value,
      email: document.querySelector("#register-email").value,
      password: document.querySelector("#register-password").value
    });

    saveLogin(result);
    registerForm.reset();
  } catch (error) {
    authStatus.textContent = error.message;
  }
});

// CHAT STORAGE

function getStorageKey() {
  return "slice_chats_" + (currentUser?.email || "guest");
}

function loadChats() {
  try {
    chats = JSON.parse(
      localStorage.getItem(getStorageKey()) || "[]"
    );
  } catch {
    chats = [];
  }

  renderHistory();
}

function saveChats() {
  localStorage.setItem(
    getStorageKey(),
    JSON.stringify(chats)
  );

  renderHistory();
}

function createChat() {
  const chat = {
    id: Date.now().toString(),
    title: "New chat",
    messages: []
  };

  chats.unshift(chat);
  currentChatId = chat.id;

  saveChats();
  renderMessages();
  showChatPage();

  input.focus();
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function renderHistory() {
  historyList.replaceChildren();

  chats.forEach(chat => {
    const button = document.createElement("button");
    button.className = "side-button";
    button.textContent = "◫ " + chat.title;

    button.addEventListener("click", () => {
      currentChatId = chat.id;
      renderMessages();
      showChatPage();
      sidebar.classList.remove("open");
    });

    historyList.append(button);
  });
}

function renderMessages() {
  messages.replaceChildren();

  const chat = getCurrentChat();

  if (!chat || !chat.messages.length) {
    welcomeArea.hidden = false;
    return;
  }

  welcomeArea.hidden = true;

  chat.messages.forEach(message => {
    const item = document.createElement("div");
    item.className = "message " + message.role;

    if (message.role === "assistant") {
      item.append(renderFormattedText(message.text));
    } else {
      item.textContent = message.text;
    }

    messages.append(item);
  });

  messages.scrollTop = messages.scrollHeight;
}

function addChatMessage(role, text) {
  const chat = getCurrentChat();

  if (!chat) return;

  chat.messages.push({
    role,
    text
  });

  if (chat.messages.length === 1 && role === "user") {
    chat.title = text.slice(0, 35);
  }

  saveChats();
  renderMessages();
}

// PAGE NAVIGATION

function showChatPage() {
  chatPage.hidden = false;
  memoryPage.hidden = true;

  if (voicePage) {
    voicePage.hidden = true;
  }

  pageTitle.textContent = "SLICE AI";

  renderMessages();
  sidebar.classList.remove("open");
}

function showMemoryPage() {
  chatPage.hidden = true;
  memoryPage.hidden = false;

  if (voicePage) {
    voicePage.hidden = true;
  }

  pageTitle.textContent = "SLICE Memory";

  loadMemories();
  sidebar.classList.remove("open");
}

function showVoicePage() {
  if (!voicePage) {
    console.error("Voice Settings page was not found in index.html");
    return;
  }

  chatPage.hidden = true;
  memoryPage.hidden = true;
  voicePage.hidden = false;

  pageTitle.textContent = "Voice Settings";

  loadVoices();
  sidebar.classList.remove("open");
}

document.querySelector("#show-chat").addEventListener(
  "click",
  showChatPage
);

document.querySelector("#show-memory").addEventListener(
  "click",
  showMemoryPage
);

const showVoiceButton = document.querySelector("#show-voice");

if (showVoiceButton) {
  showVoiceButton.addEventListener("click", showVoicePage);
}

document.querySelector("#new-chat").addEventListener("click", () => {
  createChat();
  sidebar.classList.remove("open");
});

document.querySelector("#menu-button").addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

// AI CHAT

async function send(text) {
  const value = text.trim();

  if (!value || !token || busy) return;

  if (!currentChatId || !getCurrentChat()) {
    createChat();
  }

  busy = true;

  addChatMessage("user", value);

  input.value = "";
  input.disabled = true;

  const thinking = document.createElement("div");
  thinking.className = "message assistant";
  thinking.textContent = "SLICE AI is thinking...";

  messages.append(thinking);
  welcomeArea.hidden = true;

  try {
    let result;

    if (value.toLowerCase().startsWith("remember:")) {
      const memory = value.slice(9).trim();

      if (!memory) {
        throw new Error("Please write something to remember.");
      }

      result = await api({
        action: "remember",
        memory
      }, true);

      thinking.remove();

      const reply =
        result.message || "Memory saved successfully!";

      addChatMessage("assistant", reply);
      speakText(reply);

      await loadMemories();

    } else {
      result = await api({
        action: "chat",
        message: value
      }, true);

      thinking.remove();

      const reply = result.reply || "No reply received.";

      addChatMessage("assistant", reply);
      speakText(reply);
    }

  } catch (error) {
    thinking.textContent = "Error: " + error.message;

    if (error.message === "Please log in again.") {
      logout();
    }

  } finally {
    busy = false;
    input.disabled = false;
    input.focus();
  }
}

document.querySelector("#chat-form").addEventListener(
  "submit",
  event => {
    event.preventDefault();
    send(input.value);
  }
);

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    send(button.dataset.prompt);
  });
});

// MEMORY

function renderMemories(memories) {
  memoryList.replaceChildren();

  if (!memories.length) {
    const empty = document.createElement("p");
    empty.textContent = "No saved memories yet.";
    memoryList.append(empty);
    return;
  }

  memories.forEach(memory => {
    const card = document.createElement("div");
    card.className = "memory-card";

    const content = document.createElement("p");
    content.textContent = memory.memory;

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "memory-delete";
    removeButton.textContent = "Delete";

    removeButton.addEventListener("click", async () => {
      if (!confirm("Delete this memory?")) return;

      removeButton.disabled = true;
      memoryStatus.textContent = "Deleting...";

      try {
        await api({
          action: "delete_memory",
          memoryId: memory.id
        }, true);

        memoryStatus.textContent = "Memory deleted.";
        await loadMemories();

      } catch (error) {
        memoryStatus.textContent = error.message;
        removeButton.disabled = false;
      }
    });

    card.append(content, removeButton);
    memoryList.append(card);
  });
}

async function loadMemories() {
  if (!token) return;

  memoryStatus.textContent = "Loading memories...";

  try {
    const result = await api({
      action: "list_memories"
    }, true);

    renderMemories(result.memories || []);
    memoryStatus.textContent = "";

  } catch (error) {
    memoryStatus.textContent = error.message;
  }
}

memoryForm.addEventListener("submit", async event => {
  event.preventDefault();

  const memory = memoryInput.value.trim();

  if (!memory) return;

  memoryStatus.textContent = "Saving memory...";

  try {
    await api({
      action: "remember",
      memory
    }, true);

    memoryInput.value = "";
    memoryStatus.textContent = "Memory saved!";

    await loadMemories();

  } catch (error) {
    memoryStatus.textContent = error.message;
  }
});

document.querySelector("#refresh-memories").addEventListener(
  "click",
  loadMemories
);

// LOGOUT

async function logout() {
  stopSpeaking();

  if (recognition && isListening) {
    recognition.stop();
  }

  try {
    await api({
      action: "logout"
    }, true);
  } catch (error) {
    console.error(error);
  }

  localStorage.removeItem("slice_token");
  localStorage.removeItem("slice_user");

  token = null;
  currentUser = null;
  chats = [];
  currentChatId = null;

  showAuth();
}

document.querySelector("#logout-button").addEventListener(
  "click",
  logout
);

// START APPLICATION

async function startApp() {
  if (!token || !currentUser) {
    showAuth();
    return;
  }

  try {
    await api({
      action: "list_memories"
    }, true);

    loadChats();

    if (chats.length) {
      currentChatId = chats[0].id;
    }

    showWorkspace();
    renderMessages();

  } catch (error) {
    localStorage.removeItem("slice_token");
    localStorage.removeItem("slice_user");

    token = null;
    currentUser = null;

    showAuth();
  }
}

startApp();
