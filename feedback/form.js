(() => {
  const form = document.getElementById("feedback-form");
  if (!form) return;
  const button = form.querySelector("button");
  const status = document.getElementById("feedback-status");
  const fields = [...form.querySelectorAll("input,textarea,select")];
  const board = "https://github.com/rikardwissing/portage-feedback/issues/";
  let previous, id, sending = false;
  button.disabled = false;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    const value = Object.fromEntries(new FormData(form));
    const key = JSON.stringify(value);
    if (key !== previous) {
      id = crypto.randomUUID();
      previous = key;
    }
    sending = true;
    fields.forEach(field => { field.disabled = true; });
    button.disabled = true;
    status.textContent = "Sending…";
    let success = false;
    try {
      const response = await fetch(form.action, { method: "POST", headers: { "Content-Type":"application/json" }, body: JSON.stringify({ ...value, id }), signal: AbortSignal.timeout(15000) });
      const result = await response.json();
      if (result.url && response.ok && result.url.startsWith(board) && /^\d+$/.test(result.url.slice(board.length))) {
        const link = document.createElement("a");
        link.href = result.url;
        link.textContent = "View your issue on GitHub";
        status.replaceChildren("Feedback posted. ",link);
        button.textContent = "Posted";
        success = true;
      } else {
        status.textContent = result.error || "Delivery could not be confirmed. Try again with the same message.";
        button.textContent = result.pending ? "Check submission" : "Try again";
      }
    } catch {
      status.textContent = "Delivery could not be confirmed. Your message is here to try again.";
      button.textContent = "Try again";
    } finally {
      sending = false;
      if (!success) {
        fields.forEach(field => { field.disabled = false; });
        button.disabled = false;
      }
    }
  });
})();
