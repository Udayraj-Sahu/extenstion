// content.js
(function () {
  // Expose a function to extract repo data from the current GitHub repo page
  async function extractRepoData() {
    const url = new URL(location.href);
    const path = url.pathname.split("/").filter(Boolean); // ["owner", "repo", ...]
    if (path.length < 2) return { error: "Not a repository root page." };

    const owner = path[0];
    const repo = path[1];
    const isTree = path[2] === "tree";
    let branch = "main";

    // Detect default branch from page
    const branchBtn = document.querySelector("summary[aria-label='Switch branches or tags']") ||
                      document.querySelector("span.css-truncate-target");
    const branchText = branchBtn?.innerText?.trim();
    if (branchText) branch = branchText;

    // Title & short description
    const repoNameEl = document.querySelector("strong[itemprop='name'] a");
    const repoName = repoNameEl?.innerText?.trim() || repo;

    const descriptionEl =
      document.querySelector("p[itemprop='description']") ||
      document.querySelector("div[data-test-selector='repo-desc-p']") ||
      document.querySelector("div#repository-container-header div div p");
    const description = descriptionEl?.innerText?.trim() || "";

    // Topics/tags
    const topics = [...document.querySelectorAll('a.topic-tag')].map(a => a.textContent.trim());

    // Languages (sidebar "Languages" summary)
    const langs = [...document.querySelectorAll("ul[aria-label='Languages'] li")].map(li => {
      const lang = li.querySelector("span")?.textContent?.trim();
      const pct = li.querySelector("span[aria-label*='percent']")?.textContent?.trim();
      return lang ? (pct ? `${lang} (${pct})` : lang) : null;
    }).filter(Boolean);

    // Stars & forks
    const starEl = document.querySelector('a[href$="/stargazers"] strong') || document.querySelector('a[href$="/stargazers"]');
    const forkEl = document.querySelector('a[href$="/network/members"] strong') || document.querySelector('a[href$="/network/members"]');
    const stars = starEl?.innerText?.trim() || "";
    const forks = forkEl?.innerText?.trim() || "";

    // File list snapshot (first level)
    const files = [...document.querySelectorAll("div[role='row'] a[role='gridcell']:nth-child(2)")]
      .map(a => a.textContent.trim())
      .filter(Boolean);

    // Identify helpful files
    const importantFiles = [
      "README.md","readme.md","README","LICENSE","LICENSE.md","package.json",
      "pnpm-lock.yaml","yarn.lock","package-lock.json","requirements.txt",
      "pyproject.toml","Pipfile","go.mod","Cargo.toml","pom.xml","build.gradle",
      "composer.json","Gemfile","Makefile","Dockerfile",".tool-versions",".nvmrc"
    ];

    const presentImportant = files.filter(f => importantFiles.includes(f));

    // Build raw URLs for a few known files to peek for dependencies
    function raw(owner, repo, branch, filePath) {
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
    }

    // Try fetch some known dependency files (best-effort; ignore failures)
    async function fetchText(url) {
      try {
        const r = await fetch(url, { credentials: "omit" });
        if (!r.ok) return "";
        return await r.text();
      } catch {
        return "";
      }
    }

    const depFiles = {
      packageJson: await fetchText(raw(owner, repo, branch, "package.json")),
      requirementsTxt: await fetchText(raw(owner, repo, branch, "requirements.txt")),
      pyprojectToml: await fetchText(raw(owner, repo, branch, "pyproject.toml")),
      goMod: await fetchText(raw(owner, repo, branch, "go.mod")),
      cargoToml: await fetchText(raw(owner, repo, branch, "Cargo.toml")),
      pomXml: await fetchText(raw(owner, repo, branch, "pom.xml")),
      buildGradle: await fetchText(raw(owner, repo, branch, "build.gradle")),
      composerJson: await fetchText(raw(owner, repo, branch, "composer.json"))
    };

    // Quick folder structure preview (text)
    const structurePreview = [...document.querySelectorAll("div[role='row'] svg[aria-label]")]
      .map((icon, i) => {
        const label = icon.getAttribute("aria-label"); // "Directory" or "File"
        const name = files[i] || "";
        return `${label === "Directory" ? "📁" : "📄"} ${name}`;
      })
      .filter(Boolean);

    return {
      repoUrl: location.href.split("?")[0],
      owner,
      repo: repoName,
      branch,
      description,
      topics,
      languages: langs,
      stars,
      forks,
      filesTopLevel: files.slice(0, 50),
      importantFound: presentImportant,
      structurePreview,
      depFiles
    };
  }

  // Listen for popup requests
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type === "EXTRACT_REPO_DATA") {
      (async () => {
        const data = await extractRepoData();
        sendResponse({ ok: true, data });
      })();
      return true;
    }
  });
})();
