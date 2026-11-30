import { ipc } from './gen/ipc';
import type { PickedFile } from './gen/feedback';

const dialog = document.getElementById("feedback-dialog") as HTMLDialogElement;
const form = document.getElementById("feedback-form") as HTMLFormElement;
const text = document.getElementById("feedback-text") as HTMLTextAreaElement;
const category = document.getElementById("feedback-category") as HTMLSelectElement;
const email = document.getElementById("feedback-email") as HTMLInputElement;
const count = document.getElementById("feedback-count")!;
const attachBtn = document.getElementById("feedback-attach") as HTMLButtonElement;
const fileList = document.getElementById("feedback-files") as HTMLUListElement;
const sendBtn = document.getElementById("feedback-send") as HTMLButtonElement;
const cancelBtn = document.getElementById("feedback-cancel") as HTMLButtonElement;
const status = document.getElementById("feedback-status")!;

// Keep in sync with the limits in src/main/attachments.ts.
const MAX_FILES = 10;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

let sending = false;
let files: PickedFile[] = [];

/** What stops the files from being sent, in the user's words; undefined when they are fine. */
function fileProblem(): string | undefined {
    if (files.length > MAX_FILES) return `You can attach up to ${MAX_FILES} files. Remove some to continue.`;
    const tooLarge = files.find((file) => file.size > MAX_FILE_BYTES);
    if (tooLarge) return `“${tooLarge.name}” is larger than 20 MB. Remove it to continue.`;
    return undefined;
}

function update() {
    count.textContent = `${text.value.length} / ${text.maxLength}`;
    attachBtn.disabled = sending;
    sendBtn.disabled = sending || text.value.trim() === "" || fileProblem() !== undefined;
}

function setStatus(message: string, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
}

function formatSize(bytes: number): string {
    return bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function renderFiles() {
    fileList.replaceChildren(...files.map((file) => {
        const item = document.createElement("li");
        const name = document.createElement("span");
        name.className = "file-name";
        name.textContent = file.name;
        name.title = file.name;
        const size = document.createElement("span");
        size.className = "file-size";
        size.textContent = formatSize(file.size);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "secondary file-remove";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `Remove ${file.name}`);
        remove.disabled = sending;
        remove.addEventListener("click", () => {
            files = files.filter((other) => other !== file);
            renderFiles();
            showFileProblem();
        });
        item.append(name, size, remove);
        return item;
    }));
    update();
}

function showFileProblem() {
    const problem = fileProblem();
    setStatus(problem ?? "", problem !== undefined);
}

function open() {
    setStatus("");
    sendBtn.textContent = "Send";
    update();
    if (!dialog.open) dialog.showModal();
    text.focus();
}

text.addEventListener("input", update);

attachBtn.addEventListener("click", async () => {
    try {
        const picked = await ipc.feedback.PickFiles({});
        files = [...files, ...picked.files];
    } catch (e) {
        console.error(e);
    }
    renderFiles();
    showFileProblem();
});

cancelBtn.addEventListener("click", () => dialog.close());

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    // Let the browser explain an invalid email before sending anything.
    if (!form.reportValidity()) return;
    const problem = fileProblem();
    if (problem) {
        setStatus(problem, true);
        return;
    }
    sending = true;
    renderFiles();
    setStatus("Sending…");
    let outcome = { accepted: false, filesFailed: false, problem: "" };
    try {
        outcome = await ipc.feedback.SendFeedback({
            text: text.value,
            category: category.value,
            email: email.value,
            fileIds: files.map((file) => file.id),
        });
    } catch (e) {
        console.error(e);
    }
    sending = false;
    if (outcome.accepted) {
        form.reset();
        files = [];
        renderFiles();
        sendBtn.textContent = "Send";
        if (outcome.filesFailed) {
            setStatus("Feedback sent. Files couldn’t be attached.");
        } else {
            setStatus("Thanks for your feedback!");
        }
    } else {
        // Keep what the user wrote and attached so they can retry.
        sendBtn.textContent = "Try again";
        setStatus(outcome.problem || "Couldn’t send your feedback.", true);
    }
    update();
});

// The main process asks to open the form from the Help menu.
ipc.feedbackEvents.OnOpenFeedback({}).subscribe({ next: open, error: console.error });
