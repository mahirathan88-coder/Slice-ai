
const BACKEND_URL = "https://slice-ai-backend.mahirathan88.workers.dev";

const authScreen = document.querySelector("#auth-screen");
const chatScreen = document.querySelector("#chat-screen");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const authStatus = document.querySelector("#auth-status");
const messages = document.querySelector("#messages");
const input = document.querySelector("#message-input");

const memoryForm = document.querySelector("#memory-form");
const memoryInput = document.querySelector("#memory-input");
const memoryList = document.querySelector("#memory-list");
const memoryStatus = document.querySelector("#memory-status");
const refreshMemoriesButton = document.querySelector("#refresh-memories");

let token = localStorage.getItem("slice_token");
let currentUser = JSON.parse(localStorage.getItem("slice_user") || "null");

async function api(data, authenticated = false) {
  const headers = { "Content-Type": "application/json" };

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
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(result.error || "Request failed.");
  }

  return result;
}

function showAuth() {
  authScreen.hidden = false;
  chatScreen.hidden = true;
}

function showChat() {
  authScreen.hidden = true;
  chatScreen.hidden = false;

  document.querySelector("#account-name").textContent =
    "Welcome, " + (currentUser?.name || "User");

  input.focus();
}

function saveLogin(result) {
  token = result.token;
  currentUser = result.user;

  localStorage.setItem("slice_token", token);
  localStorage.setItem("slice_user", JSON.stringify(currentUser));

  authStatus.textContent = "";
  showChat();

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

function addMessage(text, className = "message") {
  const item = document.createElement("p");
  item.className = className;
  item.textContent = text;
  messages.append(item);
  messages.scrollTop = messages.scrollHeight;
  return item;
}

// MEMORY MANAGER
function renderMemories(memories) {
  memoryList.replaceChildren();

  if (!memories.length) {
    const empty = document.createElement("p");
    empty.textContent = "No saved memories yet. Add your first memory!";
    memoryList.append(empty);
    return;
  }

  memories.forEach(memory => {
    const card = document.createElement("div");
    card.className = "memory-card";

    const text = document.createElement("p");
    text.textContent = memory.memory;

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "Delete";
    removeButton.className = "memory-delete";

    removeButton.addEventListener("click", async () => {
      if (!confirm("Delete this memory?")) return;

      removeButton.disabled = true;
      memoryStatus.textContent = "Deleting memory...";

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

    card.append(text, removeButton);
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
    memoryStatus.textContent = "Memory saved successfully!";

    await loadMemories();
  } catch (error) {
    memoryStatus.textContent = error.message;
  }
});

refreshMemoriesButton.addEventListener("click", loadMemories);

// CHAT
async function send(text) {
  const value = text.trim();

  if (!value || !token) return;

  addMessage(value, "message user");
  input.value = "";
  input.disabled = true;

  const reply = addMessage("SLICE AI is thinking...");

  try {
    let result;

    if (value.toLowerCase().startsWith("remember:")) {
      const memory = value.slice(9).trim();

      result = await api({
        action: "remember",
        memory
      }, true);

      reply.textContent = result.message || "Memory saved!";
      await loadMemories();
    } else {
      result = await api({
        action: "chat",
        message: value
      }, true);

      reply.textContent = result.reply || "No reply received.";
    }
  } catch (error) {
    reply.textContent = "Error: " + error.message;

    if (error.message === "Please log in again.") {
      localStorage.removeItem("slice_token");
      localStorage.removeItem("slice_user");
      token = null;
      currentUser = null;
      showAuth();
    }
  } finally {
    input.disabled = false;
    input.focus();
  }
}

document.querySelector("#chat-form").addEventListener("submit", event => {
  event.preventDefault();
  send(input.value);
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => send(button.dataset.prompt));
});

// LOGOUT
document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    await api({ action: "logout" }, true);
  } catch (error) {
    console.error(error);
  }

  localStorage.removeItem("slice_token");
  localStorage.removeItem("slice_user");

  token = null;
  currentUser = null;
  messages.replaceChildren();
  showAuth();
});

// START APP
async function startApp() {
  if (!token || !currentUser) {
    showAuth();
    return;
  }

  try {
    await api({ action: "list_memories" }, true);
    showChat();
    await loadMemories();
  } catch (error) {
    localStorage.removeItem("slice_token");
    localStorage.removeItem("slice_user");

    token = null;
    currentUser = null;
    showAuth();
  }
}

startApp();
