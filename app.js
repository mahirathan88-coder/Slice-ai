
const BACKEND_URL = "https://slice-ai-backend.mahirathan88.workers.dev";

/* =====================================
   1. ELEMENTS
===================================== */

const $ = selector => document.querySelector(selector);

const authScreen = $("#auth-screen");
const chatScreen = $("#chat-screen");

const loginForm = $("#login-form");
const registerForm = $("#register-form");
const authStatus = $("#auth-status");

const messages = $("#messages");
const input = $("#message-input");
const welcomeArea = $("#welcome-area");
const chatForm = $("#chat-form");

const memoryForm = $("#memory-form");
const memoryInput = $("#memory-input");
const memoryList = $("#memory-list");
const memoryStatus = $("#memory-status");

const sidebar = $("#sidebar");
const historyList = $("#history-list");

const chatPage = $("#chat-page");
const memoryPage = $("#memory-page");
const voicePage = $("#voice-page");
const pageTitle = $("#page-title");

const voiceButton = $("#voice-button");
const voiceStatus = $("#voice-status");
const stopSpeakingButton = $("#stop-speaking-button");

const voiceSelect = $("#voice-select");
const voiceSpeed = $("#voice-speed");
const voicePitch = $("#voice-pitch");
const autoSpeak = $("#auto-speak");

/* =====================================
   2. APPLICATION STATE
===================================== */

let token = localStorage.getItem("slice_token");

let currentUser = null;

try {
    currentUser = JSON.parse(
        localStorage.getItem("slice_user") || "null"
    );
} catch {
    currentUser = null;
}

let busy = false;
let isListening = false;
let isSpeaking = false;
let voiceModeEnabled = false;
let availableVoices = [];

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;

/* =====================================
   3. BACKEND CONNECTION
===================================== */

async function apiRequest(action, data = {}, authenticated = false) {
    const headers = {
        "Content-Type": "application/json"
    };

    if (authenticated && token) {
        headers.Authorization = "Bearer " + token;
    }

    const response = await fetch(BACKEND_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
            action,
            ...data
        })
    });

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok || result.success === false) {
        throw new Error(
            result.error || result.message || "Something went wrong."
        );
    }

    return result;
}

/* =====================================
   4. STATUS MESSAGES
===================================== */

function setAuthStatus(message, error = false) {
    if (!authStatus) return;

    authStatus.textContent = message;
    authStatus.style.color = error ? "#ff7777" : "#7ddba5";
}

function setMemoryStatus(message, error = false) {
    if (!memoryStatus) return;

    memoryStatus.textContent = message;
    memoryStatus.style.color = error ? "#ff7777" : "#7ddba5";
}

/* =====================================
   5. AUTHENTICATION SCREEN
===================================== */

function showAuthScreen() {
    if (authScreen) authScreen.hidden = false;
    if (chatScreen) chatScreen.hidden = true;

    stopVoiceMode();
}

function showApplication() {
    if (authScreen) authScreen.hidden = true;
    if (chatScreen) chatScreen.hidden = false;

    showChatPage();

    if (currentUser) {
        const accountName = $("#account-name");

        if (accountName) {
            accountName.textContent = currentUser.name || "User";
        }
    }

    loadMemories();
}

/* =====================================
   6. INPUT HELPERS
===================================== */

function getFormInput(form, selectors) {
    if (!form) return null;

    for (const selector of selectors) {
        const element = form.querySelector(selector);

        if (element) return element;
    }

    return null;
}

/* =====================================
   7. LOGIN
===================================== */

if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (busy) return;

        const emailInput = getFormInput(loginForm, [
            "#login-email",
            'input[name="email"]',
            'input[type="email"]'
        ]);

        const passwordInput = getFormInput(loginForm, [
            "#login-password",
            'input[name="password"]',
            'input[type="password"]'
        ]);

        const email = emailInput?.value.trim();
        const password = passwordInput?.value;

        if (!email || !password) {
            setAuthStatus("Enter your email and password.", true);
            return;
        }

        busy = true;
        setAuthStatus("Logging in...");

        const submitButton = loginForm.querySelector(
            'button[type="submit"], button:not([type])'
        );

        if (submitButton) submitButton.disabled = true;

        try {
            const result = await apiRequest("login", {
                email,
                password
            });

            token = result.token;
            currentUser = result.user;

            localStorage.setItem("slice_token", token);
            localStorage.setItem(
                "slice_user",
                JSON.stringify(currentUser)
            );

            loginForm.reset();

            setAuthStatus("Login successful!");

            showApplication();

        } catch (error) {
            setAuthStatus(error.message, true);

        } finally {
            busy = false;

            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}

/* =====================================
   8. REGISTRATION
===================================== */

if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (busy) return;

        const nameInput = getFormInput(registerForm, [
            "#register-name",
            'input[name="name"]',
            'input[type="text"]'
        ]);

        const emailInput = getFormInput(registerForm, [
            "#register-email",
            'input[name="email"]',
            'input[type="email"]'
        ]);

        const passwordInput = getFormInput(registerForm, [
            "#register-password",
            'input[name="password"]',
            'input[type="password"]'
        ]);

        const name = nameInput?.value.trim();
        const email = emailInput?.value.trim();
        const password = passwordInput?.value;

        if (!name || !email || !password) {
            setAuthStatus("Please fill in all fields.", true);
            return;
        }

        if (password.length < 8) {
            setAuthStatus(
                "Password must contain at least 8 characters.",
                true
            );
            return;
        }

        busy = true;
        setAuthStatus("Creating your account...");

        const submitButton = registerForm.querySelector(
            'button[type="submit"], button:not([type])'
        );

        if (submitButton) submitButton.disabled = true;

        try {
            const result = await apiRequest("register", {
                name,
                email,
                password
            });

            token = result.token;
            currentUser = result.user;

            localStorage.setItem("slice_token", token);
            localStorage.setItem(
                "slice_user",
                JSON.stringify(currentUser)
            );

            registerForm.reset();

            setAuthStatus("Account created successfully!");

            showApplication();

        } catch (error) {
            setAuthStatus(error.message, true);

        } finally {
            busy = false;

            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}

/* =====================================
   9. CHAT MESSAGE DISPLAY
===================================== */

function appendMessage(role, text) {
    if (!messages) return;

    const message = document.createElement("div");

    message.className =
        role === "user"
            ? "message user-message"
            : "message assistant-message";

    const content = document.createElement("div");
    content.className = "message-content";

    if (role === "assistant") {
        content.append(renderFormattedText(text));
    } else {
        content.textContent = text;
    }

    message.append(content);
    messages.append(message);

    messages.scrollTop = messages.scrollHeight;

    if (welcomeArea) {
        welcomeArea.hidden = true;
    }

    return message;
}

/* =====================================
   10. CHAT REQUEST
===================================== */

async function send(messageText) {
    const message = String(messageText || "").trim();

    if (!message || busy) return;

    if (!token) {
        appendMessage(
            "assistant",
            "Please log in to use SLICE AI."
        );
        return;
    }

    busy = true;

    if (input) input.value = "";

    appendMessage("user", message);

    const loadingMessage = appendMessage(
        "assistant",
        "SLICE is thinking..."
    );

    const sendButton = chatForm?.querySelector(
        'button[type="submit"]'
    );

    if (sendButton) sendButton.disabled = true;

    try {
        const result = await apiRequest(
            "chat",
            { message },
            true
        );

        const reply = result.reply || "I couldn't generate a response.";

        if (loadingMessage) {
            loadingMessage.remove();
        }

        appendMessage("assistant", reply);

        if (autoSpeak?.checked || voiceModeEnabled) {
            speakText(reply);
        }

    } catch (error) {
        if (loadingMessage) {
            loadingMessage.remove();
        }

        appendMessage(
            "assistant",
            "Sorry, I couldn't connect to SLICE AI.\n\n" +
            error.message
        );

    } finally {
        busy = false;

        if (sendButton) sendButton.disabled = false;

        if (
            voiceModeEnabled &&
            !isSpeaking &&
            !isListening
        ) {
            startVoiceListening();
        }

        input?.focus();
    }
}

/* =====================================
   11. CHAT FORM
===================================== */

if (chatForm) {
    chatForm.addEventListener("submit", event => {
        event.preventDefault();

        send(input?.value);
    });
}

/* =====================================
   12. NEW CHAT
===================================== */

function newChat() {
    if (messages) messages.replaceChildren();

    if (welcomeArea) welcomeArea.hidden = false;

    if (input) input.value = "";

    stopVoiceMode();

    showChatPage();
}

$("#new-chat")?.addEventListener("click", newChat);

/* =====================================
   13. SIDEBAR
===================================== */

function closeSidebar() {
    sidebar?.classList.remove("open");
}

function showChatPage() {
    if (chatPage) chatPage.hidden = false;
    if (memoryPage) memoryPage.hidden = true;
    if (voicePage) voicePage.hidden = true;

    if (pageTitle) pageTitle.textContent = "SLICE AI";

    closeSidebar();
}

function showMemoryPage() {
    if (chatPage) chatPage.hidden = true;
    if (memoryPage) memoryPage.hidden = false;
    if (voicePage) voicePage.hidden = true;

    if (pageTitle) pageTitle.textContent = "Memory";

    closeSidebar();

    loadMemories();
}

function showVoicePage() {
    if (chatPage) chatPage.hidden = true;
    if (memoryPage) memoryPage.hidden = true;
    if (voicePage) voicePage.hidden = false;

    if (pageTitle) pageTitle.textContent = "Voice Settings";

    closeSidebar();

    loadVoices();
}

$("#show-chat")?.addEventListener("click", showChatPage);
$("#show-memory")?.addEventListener("click", showMemoryPage);
$("#show-voice")?.addEventListener("click", showVoicePage);

$("#sidebar-toggle")?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
});

/* =====================================
   14. MEMORY - SAVE
===================================== */

if (memoryForm) {
    memoryForm.addEventListener("submit", async event => {
        event.preventDefault();

        const memory = memoryInput?.value.trim();

        if (!memory) {
            setMemoryStatus("Enter something to remember.", true);
            return;
        }

        setMemoryStatus("Saving memory...");

        try {
            const result = await apiRequest(
                "remember",
                { memory },
                true
            );

            memoryInput.value = "";

            setMemoryStatus(
                result.message || "Memory saved successfully."
            );

            await loadMemories();

        } catch (error) {
            setMemoryStatus(error.message, true);
        }
    });
}

/* =====================================
   15. MEMORY - LOAD
===================================== */

async function loadMemories() {
    if (!token || !memoryList) return;

    memoryList.replaceChildren();

    const loading = document.createElement("p");
    loading.textContent = "Loading memories...";

    memoryList.append(loading);

    try {
        const result = await apiRequest(
            "list_memories",
            {},
            true
        );

        memoryList.replaceChildren();

        const memories = result.memories || [];

        if (memories.length === 0) {
            const empty = document.createElement("p");
            empty.textContent = "No saved memories yet.";

            memoryList.append(empty);
            return;
        }

        memories.forEach(memory => {
            const item = document.createElement("div");
            item.className = "memory-item";

            const text = document.createElement("p");
            text.textContent = memory.memory;

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-memory-button";

            deleteButton.addEventListener("click", async () => {
                await deleteMemory(memory.id);
            });

            item.append(text, deleteButton);
            memoryList.append(item);
        });

    } catch (error) {
        memoryList.replaceChildren();

        const errorText = document.createElement("p");
        errorText.textContent = error.message;

        memoryList.append(errorText);
    }
}

/* =====================================
   16. MEMORY - DELETE
===================================== */

async function deleteMemory(memoryId) {
    if (!memoryId) return;

    try {
        await apiRequest(
            "delete_memory",
            { memoryId },
            true
        );

        setMemoryStatus("Memory deleted.");

        await loadMemories();

    } catch (error) {
        setMemoryStatus(error.message, true);
    }
}

/* =====================================
   17. LOGOUT
===================================== */

async function logout() {
    stopVoiceMode();

    try {
        if (token) {
            await apiRequest("logout", {}, true);
        }
    } catch (error) {
        console.log("Logout request failed:", error);
    }

    token = null;
    currentUser = null;

    localStorage.removeItem("slice_token");
    localStorage.removeItem("slice_user");

    if (messages) messages.replaceChildren();

    showAuthScreen();
}

$("#logout-button")?.addEventListener("click", logout);

/* =====================================
   18. MARKDOWN FORMATTING
===================================== */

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

    function appendInline(value, parent) {
        const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

        let lastIndex = 0;
        let match;

        while ((match = pattern.exec(value)) !== null) {
            parent.append(
                document.createTextNode(
                    value.slice(lastIndex, match.index)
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
            document.createTextNode(value.slice(lastIndex))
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

        copyButton.addEventListener("click", async () => {
            try {
                if (
                    navigator.clipboard &&
                    window.isSecureContext
                ) {
                    await navigator.clipboard.writeText(
                        code.textContent
                    );
                } else {
                    const temporary =
                        document.createElement("textarea");

                    temporary.value = code.textContent;
                    temporary.style.position = "fixed";
                    temporary.style.opacity = "0";

                    document.body.append(temporary);
                    temporary.select();

                    const copied =
                        document.execCommand("copy");

                    temporary.remove();

                    if (!copied) {
                        throw new Error("Copy failed");
                    }
                }

                copyButton.textContent = "Copied!";

                setTimeout(() => {
                    copyButton.textContent = "Copy";
                }, 1800);

            } catch {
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
                li
            );

            list.append(li);
            continue;
        }

        flushList();
        paragraph.push(line.trim());
    }

    flushParagraph();
    flushList();

    if (codeBlock) {
        flushCode();
    }

    return container;
}

/* =====================================
   19. VOICE OUTPUT
===================================== */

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

function speakText(text) {
    if (!("speechSynthesis" in window)) return;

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

            setTimeout(startVoiceListening, 500);
        }
    };

    speech.onerror = () => {
        isSpeaking = false;

        if (voiceModeEnabled) {
            setTimeout(startVoiceListening, 1000);
        }
    };

    isSpeaking = true;
    window.speechSynthesis.speak(speech);
}

/* =====================================
   20. STOP SPEAKING
===================================== */

function stopSpeaking() {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    isSpeaking = false;
}

if (stopSpeakingButton) {
    stopSpeakingButton.addEventListener("click", () => {
        stopSpeaking();

        if (voiceStatus) {
            voiceStatus.textContent = "SLICE stopped speaking.";
        }
    });
}

/* =====================================
   21. VOICE INPUT
===================================== */

if (SpeechRecognition) {
    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        isListening = true;

        if (voiceButton) {
            voiceButton.textContent = "🔴";
        }

        if (voiceStatus) {
            voiceStatus.textContent = "Listening...";
        }

        if (voiceModeEnabled) {
            voiceModeButton.textContent = "⏹ Stop Voice Mode";

            if (voiceStatus) {
                voiceStatus.textContent = "SLICE is listening...";
            }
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
            if (input) {
                input.value = transcript;
                input.focus();
            }

            if (voiceStatus) {
                voiceStatus.textContent =
                    "Speech converted to text. Press Send!";
            }
        }
    };

    recognition.onerror = event => {
        const errors = {
            "not-allowed": "Microphone permission denied.",
            "no-speech": "No speech detected. Try again.",
            "audio-capture": "No microphone detected.",
            "network": "Voice recognition network error."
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
        }

        if (
            voiceModeEnabled &&
            !busy &&
            !isSpeaking
        ) {
            setTimeout(startVoiceListening, 500);
        }
    };

} else {
    if (voiceButton) voiceButton.disabled = true;

    if (voiceStatus) {
        voiceStatus.textContent =
            "Voice input is not supported. Try Google Chrome.";
    }
}

/* =====================================
   22. MICROPHONE BUTTON
===================================== */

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
        } catch {
            if (voiceStatus) {
                voiceStatus.textContent =
                    "Could not start microphone. Try again.";
            }
        }
    });
}

/* =====================================
   23. VOICE MODE
===================================== */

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

if (chatForm?.parentElement) {
    chatForm.parentElement.insertBefore(
        voiceModeButton,
        chatForm
    );
}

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
        console.log("Voice recognition could not start:", error);
    }
}

function startVoiceMode() {
    if (!recognition) {
        if (voiceStatus) {
            voiceStatus.textContent =
                "Voice recognition is unavailable.";
        }
        return;
    }

    if (!("speechSynthesis" in window)) {
        if (voiceStatus) {
            voiceStatus.textContent =
                "Voice output is unavailable.";
        }
        return;
    }

    voiceModeEnabled = true;

    voiceModeButton.textContent = "⏹ Stop Voice Mode";

    if (voiceStatus) {
        voiceStatus.textContent = "Starting SLICE Voice Mode...";
    }

    startVoiceListening();
}

function stopVoiceMode() {
    voiceModeEnabled = false;

    if (recognition && isListening) {
        recognition.stop();
    }

    stopSpeaking();

    if (voiceModeButton) {
        voiceModeButton.textContent = "🎙️ Voice Mode";
    }

    if (voiceStatus) {
        voiceStatus.textContent = "Voice Mode stopped.";
    }
}

voiceModeButton.addEventListener("click", () => {
    if (voiceModeEnabled) {
        stopVoiceMode();
    } else {
        startVoiceMode();
    }
});

/* =====================================
   24. LOGIN STATE CHECK
===================================== */

if (token && currentUser) {
    showApplication();
} else {
    showAuthScreen();
}

/* =====================================
   25. OPTIONAL CHAT SUGGESTIONS
===================================== */

document.querySelectorAll("[data-prompt]").forEach(button => {
    button.addEventListener("click", () => {
        const prompt = button.dataset.prompt;

        if (input) {
            input.value = prompt;
        }

        send(prompt);
    });
});

console.log("SLICE AI app.js loaded successfully.");
