import { ipc } from './gen/ipc';

const dialog = document.getElementById("feedback-dialog") as HTMLDialogElement;
const form = document.getElementById("feedback-form") as HTMLFormElement;
const text = document.getElementById("feedback-text") as HTMLTextAreaElement;
const count = document.getElementById("feedback-count")!;
const sendBtn = document.getElementById("feedback-send") as HTMLButtonElement;
const cancelBtn = document.getElementById("feedback-cancel") as HTMLButtonElement;
const status = document.getElementById("feedback-status")!;

const messages: Record<string, string> = {
    "sent": "Thanks for your feedback",
    "not-enabled": "Feedback isn’t available for this app",
    "failed": "Couldn’t send your feedback. Try again later.",
};

let sending = false;

function update() {
    count.textContent = `${text.value.length} / ${text.maxLength}`;
    sendBtn.disabled = sending || text.value.trim() === "";
}

function open() {
    status.textContent = "";
    update();
    if (!dialog.open) dialog.showModal();
    text.focus();
}

text.addEventListener("input", () => {
    status.textContent = "";
    update();
});

cancelBtn.addEventListener("click", () => dialog.close());

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    sending = true;
    update();
    status.textContent = "Sending…";
    let result = "failed";
    try {
        result = (await ipc.feedback.SendFeedback({ text: text.value })).status;
    } catch (e) {
        console.error(e);
    }
    sending = false;
    if (result === "sent") text.value = "";
    update();
    status.textContent = messages[result] ?? messages["failed"];
});

// The main process asks to open the form from the Help menu.
ipc.feedbackEvents.OnOpenFeedback({}).subscribe({ next: open, error: console.error });
