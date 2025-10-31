// background.js — OpenRouter version
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "mistralai/mixtral-8x7b-instruct"; // ✅ correct ID
const OPENROUTER_API_KEY =
	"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"; // ← your key

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
	if (message?.type === "GENERATE_README") {
		(async () => {
			try {
				const { repoData, tone = "concise" } = message.payload || {};

				const systemPrompt = `
You are a README.md generator.
Produce clear, professional markdown including:
- Title, short description
- Features
- Tech stack
- Folder structure
- Installation, Usage
- Contributing and License
Keep tone ${tone}.
        `.trim();

				const userPrompt = `
Analyze this GitHub repository and write a README.md:

${JSON.stringify(repoData, null, 2)}
        `.trim();

				const res = await fetch(OPENROUTER_API_URL, {
					method: "POST",
					headers: {
						Authorization: `Bearer ${OPENROUTER_API_KEY}`,
						"HTTP-Referer": "https://openrouter.ai/",
						"X-Title": "GitHub Readme Writer Extension",
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						model: DEFAULT_MODEL,
						messages: [
							{ role: "system", content: systemPrompt },
							{ role: "user", content: userPrompt },
						],
						temperature: 0.5,
					}),
				});

				if (!res.ok) {
					const errText = await res.text();
					sendResponse({
						ok: false,
						error: `OpenRouter error: ${res.status} ${res.statusText} — ${errText}`,
					});
					return;
				}

				const data = await res.json();
				const content =
					data?.choices?.[0]?.message?.content?.trim() ||
					"No response from model.";
				sendResponse({ ok: true, readme: content });
			} catch (err) {
				sendResponse({ ok: false, error: err.message || String(err) });
			}
		})();

		return true; // async sendResponse
	}
});
