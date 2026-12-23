
const BACKEND_URL = "https://slice-ai-backend.mahirathan88.workers.dev";

const authScreen = document.querySelector("#auth-screen");
const chatScreen = document.querySelector("#chat-screen");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const authStatus = document.querySelector("#auth-status");
const messages = document.querySelector("#messages");
const input = document.querySelector("#message-input");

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

  const result = await response.json();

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
      result = await api({
        action: "remember",
        memory: value.slice(9).trim()
      }, true);
    } else {
      result = await api({
        action: "chat",
        message: value
      }, true);
    }

    reply.textContent = result.reply || "No reply received.";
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
  messages.innerHTML = "";
  showAuth();
});

// Check whether an existing session is still valid.
async function startApp() {
  if (!token || !currentUser) {
    showAuth();
    return;
  }

  try {
    await api({ action: "list_memories" }, true);
    showChat();
  } catch (error) {
    localStorage.removeItem("slice_token");
    localStorage.removeItem("slice_user");
    token = null;
    currentUser = null;
    showAuth();
  }
}

startApp();
