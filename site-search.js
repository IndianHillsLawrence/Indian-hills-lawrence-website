(() => {
  const searchPage = new URL("search.html", document.currentScript.src);
  for (const [number, nav] of [...document.querySelectorAll(
    "nav.desktop-nav, .mobile-menu nav, nav.section-nav:not(.section-nav--footer), .header-search"
  )].entries()) {
    const form = document.createElement("form");
    form.className = "site-search-form";
    form.setAttribute("role", "search");
    const input = document.createElement("input");
    input.type = "search";
    input.id = `site-nav-search-${number}`;
    input.placeholder = "Search this site";
    input.required = true;
    input.maxLength = 200;
    const label = document.createElement("label");
    label.className = "site-search-label";
    label.htmlFor = input.id;
    label.textContent = "Search this website";
    const button = document.createElement("button");
    button.type = "submit";
    button.textContent = "Search";
    form.append(label, input, button);
    nav.prepend(form);
  }
  for (const form of document.querySelectorAll(".site-search-form")) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = form.querySelector('input[type="search"]').value.trim();
      if (!value) return;
      const target = new URL(searchPage);
      target.hash = encodeURIComponent(value);
      if (location.pathname === target.pathname) {
        if (location.hash === target.hash) runSearch();
        else location.hash = target.hash;
      } else {
        location.assign(target.href);
      }
    });
  }

  const results = document.querySelector("#site-search-results");
  if (!results) return;
  const status = document.querySelector("#site-search-status");
  const searchInput = document.querySelector("#site-search-input");
  let index;
  let searchNumber = 0;

  async function runSearch() {
    const currentSearch = ++searchNumber;
    let query;
    try {
      query = decodeURIComponent(location.hash.slice(1)).trim();
    } catch {
      status.textContent = "The search link is invalid. Please enter a new search.";
      results.replaceChildren();
      return;
    }
    searchInput.value = query;
    results.replaceChildren();
    if (!query) {
      status.textContent = "Enter a search term to find pages and searchable documents.";
      return;
    }
    status.textContent = "Searching…";
    try {
      if (!index) {
        const response = await fetch(new URL("search-index.json", searchPage));
        if (!response.ok) throw new Error(`Search index returned ${response.status}`);
        index = await response.json();
        if (!Array.isArray(index)) throw new Error("Search index is invalid.");
        if (Array.isArray(window.campaignArticles)) {
          for (const article of window.campaignArticles) {
            index.push({
              url: `index.html#article-${article.post}`,
              title: article.title,
              text: Array.isArray(article.paragraphs) ? article.paragraphs.join(" ") : "",
              type: "Article"
            });
          }
        }
      }
      if (currentSearch !== searchNumber) return;
      const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
      const matches = index.filter((item) => {
        const text = `${item.title} ${item.text}`.toLocaleLowerCase();
        return terms.every((term) => text.includes(term));
      });
      status.textContent = `${matches.length} ${matches.length === 1 ? "result" : "results"} found.`;
      for (const item of matches) {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = new URL(item.url, searchPage).href;
        link.textContent = item.title;
        const snippet = document.createElement("p");
        const text = item.text || "";
        const position = Math.max(0, text.toLocaleLowerCase().indexOf(terms[0]) - 70);
        snippet.textContent = `${item.type}: ${position ? "…" : ""}${text.slice(position, position + 220)}${position + 220 < text.length ? "…" : ""}`;
        li.append(link, snippet);
        results.append(li);
      }
    } catch (error) {
      console.error("Site search failed:", error);
      if (currentSearch !== searchNumber) return;
      status.textContent = "Search is unavailable. Please try again later.";
    }
  }
  window.addEventListener("hashchange", runSearch);
  runSearch();
})();
