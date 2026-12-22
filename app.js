const form = document.querySelector("#chat-form");
const input = document.querySelector("#message-input");
const messages = document.querySelector("#messages");

function send(text) {
  const value = text.trim();
  if (!value) return;

  const user = document.createElement("p");
  user.className = "message user";
  user.textContent = value;
  messages.append(user);

  const reply = document.createElement("p");
  reply.className = "message";
  reply.textContent =
    "Thanks for trying SLICE AI! Your message was received. The real AI engine is our next development step.";
  messages.append(reply);

  input.value = "";
}

form.addEventListener("submit", event => {
  event.preventDefault();
  send(input.value);
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => send(button.dataset.prompt));
});
