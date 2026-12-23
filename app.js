const form = document.querySelector("#chat-form");
const input = document.querySelector("#message-input");
const messages = document.querySelector("#messages");

const BACKEND_URL =
  "https://slice-ai-backend.mahirathan88.workers.dev";

// Create a persistent browser ID
let userId = localStorage.getItem("slice_user_id");

if (!userId) {
  userId = crypto.randomUUID();
  localStorage.setItem("slice_user_id", userId);
}

function addMessage(text, className = "message") {
  const item = document.createElement("p");
  item.className = className;
  item.textContent = text;
  messages.append(item);
  return item;
}

async function send(text) {
  const value = text.trim();
  if (!value) return;

  addMessage(value, "message user");
  input.value = "";
  input.disabled = true;

  const reply = addMessage("SLICE AI is thinking…");

  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: value,
        userId: userId
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "HTTP " + response.status);
    }

    reply.textContent = data.reply || "No reply received.";
  } catch (error) {
    reply.textContent = "Error: " + error.message;
    console.error(error);
  } finally {
    input.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  send(input.value);
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    send(button.dataset.prompt);
  });
});
