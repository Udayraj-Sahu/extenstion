// popup.js — enhanced version
const statusEl = document.getElementById("status");
const outputEl = document.getElementById("output");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const analyzeBtn = document.getElementById("analyzeBtn");
const toneSelect = document.getElementById("toneSelect");
const optionsLink = document.getElementById("optionsLink");
const reloadBtn = document.getElementById("reloadBtn");

let typingTimer;

// === UI Helpers ===
function setStatus(msg, isError = false) {
	statusEl.textContent = msg || "";
	statusEl.style.color = isError ? "#ef4444" : "#9ca3af";
}
function toggleLoader(show) {
	document.getElementById("loader").classList.toggle("hidden", !show);
}
function enableActions(enabled) {
	copyBtn.disabled = !enabled;
	downloadBtn.disabled = !enabled;
}

// === Actions ===
optionsLink.addEventListener("click", (e) => {
	e.preventDefault();
	if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
});

reloadBtn.addEventListener("click", () => {
	outputEl.value = "";
	setStatus("Cleared. Ready for new analysis.");
	enableActions(false);
});

copyBtn.addEventListener("click", async () => {
	const text = outputEl.value.trim();
	if (!text) return;
	try {
		await navigator.clipboard.writeText(text);
		setStatus("✅ README copied to clipboard.");
	} catch {
		setStatus("Could not copy. Please copy manually.", true);
	}
});

downloadBtn.addEventListener("click", () => {
	const text = outputEl.value.trim();
	if (!text) return;
	const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = "README.md";
	a.click();
	URL.revokeObjectURL(url);
	setStatus("💾 README.md downloaded.");
});

// === Typing Animation ===
function animateOutputText(text) {
	outputEl.value = "";
	let i = 0;
	clearInterval(typingTimer);
	typingTimer = setInterval(() => {
		if (i < text.length) {
			outputEl.value += text[i++];
			outputEl.scrollTop = outputEl.scrollHeight;
		} else {
			clearInterval(typingTimer);
		}
	}, 12); // typing speed
}

// === Main Analyze Function ===
analyzeBtn.addEventListener("click", async () => {
	setStatus("Analyzing this GitHub repo...");
	toggleLoader(true);
	enableActions(false);
	outputEl.value = "";

	const [tab] = await chrome.tabs.query({
		active: true,
		currentWindow: true,
	});
	if (!tab || !/^https:\/\/github\.com\/[^/]+\/[^/]+/.test(tab.url || "")) {
		setStatus("Open a GitHub repository root page first.", true);
		toggleLoader(false);
		return;
	}

	try {
		// Extract repo data
		const extract = await chrome.tabs.sendMessage(tab.id, {
			type: "EXTRACT_REPO_DATA",
		});
		if (!extract?.ok) {
			setStatus("Unable to read the repository page.", true);
			toggleLoader(false);
			return;
		}

		const repoData = extract.data;
		if (repoData?.error) {
			setStatus(repoData.error, true);
			toggleLoader(false);
			return;
		}

		setStatus("Generating README with AI...");
		const tone = toneSelect.value;

		// Ask background to call AI
		chrome.runtime.sendMessage(
			{ type: "GENERATE_README", payload: { repoData, tone } },
			(response) => {
				toggleLoader(false);
				if (!response?.ok) {
					setStatus(
						response?.error || "Failed to generate README.",
						true
					);
					return;
				}

				const readme = response.readme.trim();
				setStatus("✅ README generated successfully!");
				enableActions(true);
				animateOutputText(readme);
			}
		);
	} catch (e) {
		console.error(e);
		setStatus("Something went wrong. Check console.", true);
		toggleLoader(false);
	}
});
