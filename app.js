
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

const voiceAssistantPage = $("#voice-assistant-page");
const voiceAssistantToggle = $("#slice-voice-toggle");
const voiceAssistantStop = $("#slice-voice-stop");
const voiceAssistantState = $("#slice-voice-state");
const voiceAssistantDescription = $("#slice-voice-description");
const voiceAssistantOrb = $("#slice-voice-orb");

const voiceButton = $("#voice-button");
const voiceStatus = $("#voice-status");
const stopSpeakingButton = $("#stop-speaking-button");

const voiceSelect = $("#voice-select");
const voiceSpeed = $("#voice-speed");
const voicePitch = $("#voice-pitch");
const autoSpeak = $("#auto-speak");

/* IMAGE GENERATOR ELEMENTS */

const imageGeneratorPage = $("#image-generator-page");
const imageGeneratorForm = $("#image-generator-form");
const imagePrompt = $("#image-prompt");
const imagePromptCount = $("#image-prompt-count");
const generateImageButton = $("#generate-image-button");
const imageGeneratorStatus = $("#image-generator-status");
const generatedImageContainer = $("#generated-image-container");
const generatedImage = $("#generated-image");
const downloadGeneratedImage = $("#download-generated-image");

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

let imageGenerating = false;

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;
let voiceModeButton = null;

/* WEB SEARCH STATE */

let sliceManualSearch = false;
let sliceSearchResults = [];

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

function setImageStatus(message, error = false) {
    if (!imageGeneratorStatus) return;

    imageGeneratorStatus.textContent = message;
    imageGeneratorStatus.style.color = error ? "#ff7777" : "#a1a1aa";
}

/* =====================================
   5. VOICE ASSISTANT UI
===================================== */

function updateVoiceAssistantUI(state, description) {
    if (voiceAssistantState) {
        voiceAssistantState.textContent = state;
    }

    if (voiceAssistantDescription) {
        voiceAssistantDescription.textContent = description;
    }

    if (voiceAssistantOrb) {
        voiceAssistantOrb.classList.remove(
            "listening",
            "speaking"
        );

        if (state === "Listening...") {
            voiceAssistantOrb.classList.add("listening");
        }

        if (state === "SLICE is speaking...") {
            voiceAssistantOrb.classList.add("speaking");
        }
    }

    if (voiceAssistantToggle) {
        voiceAssistantToggle.textContent = voiceModeEnabled
            ? "Stop Voice Mode"
            : "Start Voice Mode";
    }

    if (voiceAssistantStop) {
        voiceAssistantStop.hidden = !isSpeaking;
    }
}

/* =====================================
   6. AUTHENTICATION SCREEN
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
   7. INPUT HELPERS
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
   8. LOGIN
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
   9. REGISTRATION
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
   10. CHAT MESSAGE DISPLAY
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
   11. CHAT REQUEST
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
   12. CHAT FORM
===================================== */

if (chatForm) {
    chatForm.addEventListener("submit", event => {
        event.preventDefault();

        send(input?.value);
    });
}

/* =====================================
   13. NEW CHAT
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
   14. SIDEBAR AND PAGE NAVIGATION
===================================== */

function closeSidebar() {
    sidebar?.classList.remove("open");
}

function hideAllPages() {
    if (chatPage) chatPage.hidden = true;
    if (memoryPage) memoryPage.hidden = true;
    if (voicePage) voicePage.hidden = true;
    if (voiceAssistantPage) voiceAssistantPage.hidden = true;
    if (imageGeneratorPage) imageGeneratorPage.hidden = true;
}

function showChatPage() {
    stopVoiceMode();

    hideAllPages();

    if (chatPage) chatPage.hidden = false;

    if (pageTitle) {
        pageTitle.textContent = "SLICE AI";
    }

    closeSidebar();
}

function showMemoryPage() {
    stopVoiceMode();

    hideAllPages();

    if (memoryPage) memoryPage.hidden = false;

    if (pageTitle) {
        pageTitle.textContent = "Memory";
    }

    closeSidebar();

    loadMemories();
}

function showVoicePage() {
    stopVoiceMode();

    hideAllPages();

    if (voicePage) voicePage.hidden = false;

    if (pageTitle) {
        pageTitle.textContent = "Voice Settings";
    }

    closeSidebar();

    loadVoices();
}

function showVoiceAssistantPage() {
    stopVoiceMode();

    hideAllPages();

    if (voiceAssistantPage) {
        voiceAssistantPage.hidden = false;
    }

    if (pageTitle) {
        pageTitle.textContent = "SLICE Voice Assistant";
    }

    closeSidebar();

    updateVoiceAssistantUI(
        "Ready to listen",
        "Tap Start Voice Mode whenever you are ready."
    );
}

function showImageGeneratorPage() {
    stopVoiceMode();

    hideAllPages();

    if (imageGeneratorPage) {
        imageGeneratorPage.hidden = false;
    }

    if (pageTitle) {
        pageTitle.textContent = "Image Generator";
    }

    closeSidebar();
}

$("#show-chat")?.addEventListener("click", showChatPage);
$("#show-memory")?.addEventListener("click", showMemoryPage);
$("#show-voice")?.addEventListener("click", showVoicePage);

$("#show-voice-assistant")?.addEventListener(
    "click",
    showVoiceAssistantPage
);

$("#show-image-generator")?.addEventListener(
    "click",
    showImageGeneratorPage
);

$("#sidebar-toggle")?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
});

/* =====================================
   15. MEMORY - SAVE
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
   16. MEMORY - LOAD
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
   17. MEMORY - DELETE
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
   18. IMAGE GENERATOR
===================================== */

function updateImagePromptCount() {
    if (!imagePrompt || !imagePromptCount) return;

    imagePromptCount.textContent =
        imagePrompt.value.length + " / 1000";
}

imagePrompt?.addEventListener(
    "input",
    updateImagePromptCount
);

updateImagePromptCount();

if (imageGeneratorForm) {
    imageGeneratorForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (imageGenerating) return;

        if (!token) {
            setImageStatus(
                "Please log in before generating images.",
                true
            );
            return;
        }

        const prompt = imagePrompt?.value.trim();

        if (!prompt) {
            setImageStatus(
                "Please describe the image you want to create.",
                true
            );
            imagePrompt?.focus();
            return;
        }

        if (prompt.length > 1000) {
            setImageStatus(
                "Your prompt must be 1000 characters or fewer.",
                true
            );
            return;
        }

        imageGenerating = true;

        if (generateImageButton) {
            generateImageButton.disabled = true;
            generateImageButton.textContent = "Generating...";
        }

        if (generatedImageContainer) {
            generatedImageContainer.hidden = true;
        }

        setImageStatus(
            "Creating your image. This may take a little while..."
        );

        try {
            const result = await apiRequest(
                "generate_image",
                { prompt },
                true
            );

            if (!result.image) {
                throw new Error(
                    "The server did not return an image."
                );
            }

            let imageData = result.image;

            // Accept either a data URL or raw base64.
            if (!imageData.startsWith("data:")) {
                imageData = "data:image/jpeg;base64," + imageData;
            }

            if (generatedImage) {
                generatedImage.onload = () => {
                    if (generatedImageContainer) {
                        generatedImageContainer.hidden = false;
                    }
                };

                generatedImage.onerror = () => {
                    setImageStatus(
                        "The image was generated, but could not be displayed.",
                        true
                    );
                };

                generatedImage.src = imageData;
                generatedImage.alt = prompt;
            }

            if (downloadGeneratedImage) {
                downloadGeneratedImage.href = imageData;
                downloadGeneratedImage.download =
                    "slice-ai-generated-image.jpg";
                downloadGeneratedImage.hidden = false;
            }

            setImageStatus(
                "Your image is ready! You can download it below."
            );

        } catch (error) {
            console.error("Image generation error:", error);

            setImageStatus(
                "Image generation failed: " + error.message,
                true
            );

        } finally {
            imageGenerating = false;

            if (generateImageButton) {
                generateImageButton.disabled = false;
                generateImageButton.textContent = "🎨 Generate Image";
            }
        }
    });
}

/* =====================================
   19. LOGOUT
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

    if (generatedImage) generatedImage.removeAttribute("src");

    if (generatedImageContainer) {
        generatedImageContainer.hidden = true;
    }

    showAuthScreen();
}

$("#logout-button")?.addEventListener("click", logout);

/* =====================================
   20. MARKDOWN FORMATTING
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
   21. VOICE OUTPUT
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

        if (voiceModeEnabled) {
            updateVoiceAssistantUI(
                "SLICE is speaking...",
                "SLICE is responding to your question."
            );
        }
    };

    speech.onend = () => {
        isSpeaking = false;

        updateVoiceAssistantUI(
            voiceModeEnabled ? "Listening..." : "Ready to listen",
            voiceModeEnabled
                ? "Ask SLICE another question."
                : "Tap Start Voice Mode to begin."
        );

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

        updateVoiceAssistantUI(
            voiceModeEnabled ? "Listening..." : "Ready to listen",
            "Speech playback ended or could not be completed."
        );

        if (voiceModeEnabled) {
            setTimeout(startVoiceListening, 1000);
        }
    };

    isSpeaking = true;
    window.speechSynthesis.speak(speech);
}

/* =====================================
   22. STOP SPEAKING
===================================== */

function stopSpeaking() {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    isSpeaking = false;

    updateVoiceAssistantUI(
        voiceModeEnabled ? "Listening..." : "Ready to listen",
        voiceModeEnabled
            ? "Speech stopped. You can ask another question."
            : "Tap Start Voice Mode to begin."
    );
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
   23. VOICE INPUT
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

        if (voiceModeEnabled && voiceModeButton) {
            voiceModeButton.textContent = "⏹ Stop Voice Mode";

            if (voiceStatus) {
                voiceStatus.textContent = "SLICE is listening...";
            }

            updateVoiceAssistantUI(
                "Listening...",
                "SLICE is listening. Speak your question."
            );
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

            updateVoiceAssistantUI(
                "Thinking...",
                "SLICE is processing your question."
            );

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

        const errorMessage =
            errors[event.error] || "Voice input error.";

        if (voiceStatus) {
            voiceStatus.textContent = errorMessage;
        }

        if (event.error === "not-allowed") {
            stopVoiceMode();

            updateVoiceAssistantUI(
                "Microphone permission needed",
                "Allow microphone access in your browser settings."
            );
        } else if (voiceModeEnabled) {
            updateVoiceAssistantUI(
                "Voice input error",
                errorMessage
            );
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

    updateVoiceAssistantUI(
        "Voice unavailable",
        "Use a supported browser such as Google Chrome."
    );
}

/* =====================================
   24. MICROPHONE BUTTON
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
   25. VOICE MODE
===================================== */

voiceModeButton = document.createElement("button");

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
        updateVoiceAssistantUI(
            "Voice unavailable",
            "Voice recognition is not supported in this browser."
        );

        return;
    }

    if (!("speechSynthesis" in window)) {
        updateVoiceAssistantUI(
            "Voice unavailable",
            "Speech output is not supported in this browser."
        );

        return;
    }

    voiceModeEnabled = true;

    if (voiceModeButton) {
        voiceModeButton.textContent = "⏹ Stop Voice Mode";
    }

    updateVoiceAssistantUI(
        "Starting...",
        "Please allow microphone access if requested."
    );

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

    updateVoiceAssistantUI(
        "Ready to listen",
        "Tap Start Voice Mode whenever you are ready."
    );
}

voiceModeButton.addEventListener("click", () => {
    if (voiceModeEnabled) {
        stopVoiceMode();
    } else {
        startVoiceMode();
    }
});

/* =====================================
   26. VOICE ASSISTANT PAGE CONTROLS
===================================== */

if (voiceAssistantToggle) {
    voiceAssistantToggle.addEventListener("click", () => {
        if (voiceModeEnabled) {
            stopVoiceMode();

            updateVoiceAssistantUI(
                "Ready to listen",
                "Voice Mode has stopped."
            );

        } else {
            showVoiceAssistantPage();
            startVoiceMode();
        }
    });
}

if (voiceAssistantStop) {
    voiceAssistantStop.addEventListener("click", () => {
        stopSpeaking();

        if (voiceModeEnabled) {
            updateVoiceAssistantUI(
                "Listening...",
                "Speech playback stopped. Speak when ready."
            );

            startVoiceListening();
        } else {
            updateVoiceAssistantUI(
                "Ready to listen",
                "Tap Start Voice Mode to begin."
            );
        }
    });
}

/* =====================================
   27. FREE WEB SEARCH
===================================== */

const sliceWebSearchButton = document.createElement("button");

sliceWebSearchButton.type = "button";
sliceWebSearchButton.id = "slice-web-search";
sliceWebSearchButton.textContent = "🌐 Web Search: OFF";

sliceWebSearchButton.style.cssText = `
    display: block;
    margin: 0 auto 12px;
    padding: 11px 18px;
    border-radius: 12px;
    border: 1px solid #52658a;
    background: #172746;
    color: white;
    cursor: pointer;
`;

sliceWebSearchButton.addEventListener("click", () => {
    sliceManualSearch = !sliceManualSearch;

    sliceWebSearchButton.textContent = sliceManualSearch
        ? "🌐 Web Search: ON"
        : "🌐 Web Search: OFF";

    sliceWebSearchButton.style.background =
        sliceManualSearch ? "#164e63" : "#172746";
});

if (chatForm?.parentElement) {
    chatForm.parentElement.insertBefore(
        sliceWebSearchButton,
        chatForm
    );
}

async function sliceWikipediaSearch(query) {
    const url = new URL("https://en.wikipedia.org/w/api.php");

    url.search = new URLSearchParams({
        action: "query",
        list: "search",
        srsearch: query,
        srlimit: "5",
        format: "json",
        origin: "*"
    });

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Search service unavailable.");
    }

    const data = await response.json();

    const pages = data.query?.search || [];

    return pages.map(page => ({
        title: page.title,
        description: page.snippet
            .replace(/<[^>]*>/g, ""),
        url:
            "https://en.wikipedia.org/wiki/" +
            encodeURIComponent(page.title.replace(/ /g, "_"))
    }));
}

function sliceDisplaySearchResults(results) {
    if (!messages || !results.length) return;

    const wrapper = document.createElement("div");
    wrapper.className = "message assistant-message";

    const content = document.createElement("div");
    content.className = "message-content";

    const heading = document.createElement("h3");
    heading.textContent = "🌐 Web Search Sources";

    content.append(heading);

    results.forEach(result => {
        const item = document.createElement("div");

        item.style.cssText = `
            margin: 12px 0;
            padding: 12px;
            border-radius: 10px;
            background: rgba(100, 140, 200, 0.10);
        `;

        const link = document.createElement("a");
        link.textContent = result.title;
        link.href = result.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.style.color = "#80baff";

        const description = document.createElement("p");
        description.textContent = result.description;

        item.append(link, description);
        content.append(item);
    });

    wrapper.append(content);
    messages.append(wrapper);

    messages.scrollTop = messages.scrollHeight;
}

/*
   Search first, then pass the search reference
   to the original chat function.
*/

const sliceOriginalSend = send;

send = async function(messageText) {
    const message = String(messageText || "").trim();

    if (!message || busy) return;

    if (!token) {
        return sliceOriginalSend(message);
    }

    const keywords = [
        "latest",
        "today",
        "current",
        "currently",
        "recent",
        "news",
        "update",
        "updates",
        "2026",
        "2027",
        "this week",
        "this month",
        "price",
        "weather"
    ];

    const automaticSearch = keywords.some(keyword =>
        message.toLowerCase().includes(keyword)
    );

    const searchRequested =
        sliceManualSearch || automaticSearch;

    if (!searchRequested) {
        return sliceOriginalSend(message);
    }

    /*
       Do not set the main chat busy flag here.
       The original send function needs that flag
       to remain false when it is called.
    */

    let results = [];

    try {
        results = await sliceWikipediaSearch(message);

        sliceSearchResults = results;

    } catch (error) {
        console.error("SLICE Web Search:", error);
    }

    let reference = "";

    if (results.length) {
        reference = results.map((item, index) => `
Source ${index + 1}: ${item.title}
URL: ${item.url}
Information: ${item.description}
`).join("\n");
    } else {
        reference = "No matching Wikipedia results were found.";
    }

    const enhancedMessage = `
${message}

WEB SEARCH REFERENCE:
${reference}

Use the reference information when answering.
Do not claim information is current unless the sources support it.
`;

    await sliceOriginalSend(enhancedMessage);

    if (results.length) {
        sliceDisplaySearchResults(results);
    }
};

/* =====================================
   28. LOGIN STATE CHECK
===================================== */

if (token && currentUser) {
    showApplication();
} else {
    showAuthScreen();
}

/* =====================================
   29. OPTIONAL CHAT SUGGESTIONS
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

/* =====================================
   30. APPLICATION READY
===================================== */

console.log("SLICE AI app.js loaded successfully.");
console.log("Image Generator loaded successfully.");
console.log("SLICE AI Web Search loaded successfully.");
