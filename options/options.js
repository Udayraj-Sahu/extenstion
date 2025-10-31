// options.js
const apiKeyInput = document.getElementById("apiKey");
const saveBtn = document.getElementById("saveBtn");
const statusEl = document.getElementById("status");

async function load() {
  const { apiKey } = await chrome.storage.sync.get(["apiKey"]);
  if (apiKey) apiKeyInput.value = apiKey;
}
load();

saveBtn.addEventListener("click", async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    statusEl.textContent = "Please enter a valid API key.";
    return;
  }
  await chrome.storage.sync.set({ apiKey });
  statusEl.textContent = "Saved ✅";
  setTimeout(() => (statusEl.textContent = ""), 2000);
});
