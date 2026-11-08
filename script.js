
const API_URL = "https://unsaid-api.darkside6778967.workers.dev";

const login = document.getElementById("login");
const loginForm = document.getElementById("loginForm");
const loginStatus = document.getElementById("loginStatus");

const composer = document.getElementById("composer");
const preview = document.getElementById("preview");
const received = document.getElementById("received");
const receivedList = document.getElementById("receivedList");
const form = document.getElementById("messageForm");
const messageInput = document.getElementById("message");
const delayInput = document.getElementById("delay");

let token = sessionStorage.getItem("unsaidToken");
let currentMessageId = null;
let savedMessage = "";
let deliveryDate = null;
let editingMessage = false;

// Add logout button
const logoutButton = document.createElement("button");
logoutButton.type = "button";
logoutButton.textContent = "Log out";
logoutButton.className = "primary-btn";
logoutButton.style.margin = "10px auto";
logoutButton.style.display = "none";

document.querySelector("main").prepend(logoutButton);

logoutButton.addEventListener("click", () => logout());

// API helper
async function api(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
    };

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers
    });

    const data = await response.json();

    if (response.status === 401 && path !== "/api/login") {
        logout(false);
        throw new Error("Your session expired. Please log in again.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
    }

    return data;
}

function showComposer() {
    login.classList.add("hidden");
    composer.classList.remove("hidden");
    preview.classList.add("hidden");
    received.classList.add("hidden");
    logoutButton.style.display = "block";
}

function logout(showMessage = true) {
    if (token) {
        fetch(`${API_URL}/api/logout`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }).catch(() => {});
    }

    token = null;
    currentMessageId = null;
    savedMessage = "";
    deliveryDate = null;
    editingMessage = false;

    sessionStorage.removeItem("unsaidToken");

    login.classList.remove("hidden");
    composer.classList.add("hidden");
    preview.classList.add("hidden");
    received.classList.add("hidden");
    logoutButton.style.display = "none";

    if (showMessage) {
        loginStatus.textContent = "You have logged out.";
    }
}

// Login
loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const userId = document.getElementById("username").value;
    console.log("Selected account:", userId);
    const pin = document.getElementById("loginPin").value;
    console.log("PIN length:", pin.length);
console.log("Exactly 8 digits:", /^\d{8}$/.test(pin));

    loginStatus.textContent = "Checking your PIN...";

    try {
        const data = await api("/api/login", {
            method: "POST",
            body: JSON.stringify({ userId, pin })
        });

        token = data.token;
        sessionStorage.setItem("unsaidToken", token);

        loginForm.reset();
        loginStatus.textContent = "Welcome to Unsaid.";

        showComposer();
    } catch (error) {
        loginStatus.textContent = error.message;
    }
});

// Restore session
async function restoreSession() {
    if (!token) return;

    try {
        await api("/api/session");
        showComposer();
    } catch (error) {
        console.log(error.message);
    }
}

restoreSession();

// Save a new message or update an existing one
form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const message = messageInput.value.trim();

    if (!message) {
        alert("Please write something first.");
        return;
    }

    try {
        if (editingMessage && currentMessageId) {
            await api(`/api/messages/${currentMessageId}`, {
                method: "PATCH",
                body: JSON.stringify({ message })
            });

            savedMessage = message;
            editingMessage = false;
        } else {
            const delayHours = Number(delayInput.value);

            const data = await api("/api/messages", {
                method: "POST",
                body: JSON.stringify({
                    message,
                    delayHours
                })
            });

            currentMessageId = data.id;
            savedMessage = message;
            deliveryDate = new Date(data.scheduledAt);
        }

        showPreview();
    } catch (error) {
        alert(error.message);
    }
});

// Display preview
function showPreview() {
    document.getElementById("previewMessage").textContent = savedMessage;

    document.getElementById("previewTime").textContent =
        deliveryDate ? deliveryDate.toLocaleString() : "Saved";

    composer.classList.add("hidden");
    preview.classList.remove("hidden");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// Edit message
document.getElementById("editBtn").addEventListener("click", function() {
    editingMessage = true;

    composer.classList.remove("hidden");
    preview.classList.add("hidden");

    messageInput.value = savedMessage;

    window.scrollTo({ top: 0, behavior: "smooth" });
});

// Cancel message
document.getElementById("cancelBtn").addEventListener("click", async function() {
    if (!currentMessageId) return;

    if (!confirm("Are you sure you want to cancel this message?")) {
        return;
    }

    try {
        await api(`/api/messages/${currentMessageId}`, {
            method: "DELETE"
        });

        currentMessageId = null;
        savedMessage = "";
        deliveryDate = null;
        editingMessage = false;

        form.reset();

        composer.classList.remove("hidden");
        preview.classList.add("hidden");

        alert("Message cancelled.");
    } catch (error) {
        alert(error.message);
    }
});

// Open received messages
const receivedButton = document.createElement("button");
receivedButton.type = "button";
receivedButton.className = "primary-btn";
receivedButton.textContent = "View received messages ♡";
receivedButton.style.marginTop = "15px";

composer.appendChild(receivedButton);
const scheduledButton = document.createElement("button");
scheduledButton.type = "button";
scheduledButton.className = "primary-btn";
scheduledButton.textContent = "My Scheduled Messages ♡";
scheduledButton.style.marginTop = "10px";

composer.appendChild(scheduledButton);
const backButton = document.createElement("button");
backButton.type = "button";
backButton.className = "primary-btn";
backButton.textContent = "Back to writing";

received.appendChild(backButton);

receivedButton.addEventListener("click", loadReceivedMessages);

backButton.addEventListener("click", function() {
    received.classList.add("hidden");
    composer.classList.remove("hidden");
});

async function loadReceivedMessages() {
    receivedList.textContent = "Loading messages...";

    composer.classList.add("hidden");
    preview.classList.add("hidden");
    received.classList.remove("hidden");

    try {
        const data = await api("/api/messages/received");

        receivedList.replaceChildren();

        if (!data.messages.length) {
            receivedList.textContent = "No messages have arrived yet.";
            return;
        }

        data.messages.forEach(item => {
            const card = document.createElement("div");
            card.className = "card";

            const message = document.createElement("p");
            message.textContent = item.message;

            const date = document.createElement("small");
            date.textContent =
                new Date(item.scheduled_at).toLocaleString();

            card.appendChild(message);
            card.appendChild(date);

            receivedList.appendChild(card);
        });

    } catch (error) {
        receivedList.textContent = error.message;
    }
}
// Scheduled messages screen
const scheduledSection = document.createElement("section");
scheduledSection.className = "card hidden";
scheduledSection.innerHTML = `
  <h2>My Scheduled Messages ♡</h2>
  <div id="scheduledList"></div>
  <button type="button" class="primary-btn" id="backScheduled">
    Back to writing
  </button>
`;

document.querySelector("main").appendChild(scheduledSection);

const scheduledList = scheduledSection.querySelector("#scheduledList");

scheduledButton.addEventListener("click", loadScheduledMessages);

document.getElementById("backScheduled").addEventListener("click", () => {
  scheduledSection.classList.add("hidden");
  composer.classList.remove("hidden");
});

async function loadScheduledMessages() {
  composer.classList.add("hidden");
  preview.classList.add("hidden");
  received.classList.add("hidden");
  scheduledSection.classList.remove("hidden");

  scheduledList.textContent = "Loading...";

  try {
    const data = await api("/api/messages");
    scheduledList.replaceChildren();

    if (!data.messages.length) {
      scheduledList.textContent = "No scheduled messages yet.";
      return;
    }

    data.messages.forEach(item => {
      const card = document.createElement("div");
      card.className = "card";

      const message = document.createElement("p");
      message.textContent = item.message;

      const date = document.createElement("small");
      date.textContent = new Date(item.scheduled_at).toLocaleString();

      const edit = document.createElement("button");
      edit.className = "primary-btn";
      edit.textContent = "Edit";

      edit.addEventListener("click", () => {
        currentMessageId = item.id;
        savedMessage = item.message;
        deliveryDate = new Date(item.scheduled_at);
        editingMessage = true;

        messageInput.value = item.message;
        scheduledSection.classList.add("hidden");
        composer.classList.remove("hidden");
      });

      const cancel = document.createElement("button");
      cancel.className = "primary-btn";
      cancel.textContent = "Cancel";

      cancel.addEventListener("click", async () => {
        if (!confirm("Cancel this scheduled message?")) return;

        try {
          await api(`/api/messages/${item.id}`, {
            method: "DELETE"
          });
          loadScheduledMessages();
        } catch (error) {
          alert(error.message);
        }
      });

      card.append(message, date, edit, cancel);
      scheduledList.appendChild(card);
    });
  } catch (error) {
    scheduledList.textContent = error.message;
  }
}