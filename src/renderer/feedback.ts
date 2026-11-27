import { ipc } from './gen/ipc';

const dialog = document.getElementById("feedback-dialog") as HTMLDialogElement;
const form = document.getElementById("feedback-form") as HTMLFormElement;
const text = document.getElementById("feedback-text") as HTMLTextAreaElement;
const category = document.getElementById("feedback-category") as HTMLSelectElement;
const email = document.getElementById("feedback-email") as HTMLInputElement;
const count = document.getElementById("feedback-count")!;
const sendBtn = document.getElementById("feedback-send") as HTMLButtonElement;
const cancelBtn = document.getElementById("feedback-cancel") as HTMLButtonElement;
const status = document.getElementById("feedback-status")!;

let sending = false;

function update() {
    count.textContent = `${text.value.length} / ${text.maxLength}`;
    sendBtn.disabled = sending || text.value.trim() === "";
}

function setStatus(message: string, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
}

function open() {
    setStatus("");
    sendBtn.textContent = "Send";
    update();
    if (!dialog.open) dialog.showModal();
    text.focus();
}

text.addEventListener("input", update);

cancelBtn.addEventListener("click", () => dialog.close());

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    // Let the browser explain an invalid email before sending anything.
    if (!form.reportValidity()) return;
    sending = true;
    update();
    setStatus("Sending…");
    let accepted = false;
    try {
        accepted = (await ipc.feedback.SendFeedback({
            text: text.value,
            category: category.value,
            email: email.value,
        })).accepted;
    } catch (e) {
        console.error(e);
    }
    sending = false;
    if (accepted) {
        form.reset();
        sendBtn.textContent = "Send";
        setStatus("Thanks for your feedback!");
    } else {
        // Keep what the user wrote so they can retry.
        sendBtn.textContent = "Try again";
        setStatus("Couldn’t send your feedback.", true);
    }
    update();
});

// The main process asks to open the form from the Help menu.
ipc.feedbackEvents.OnOpenFeedback({}).subscribe({ next: open, error: console.error });
