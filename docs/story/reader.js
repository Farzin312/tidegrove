(() => {
  const folder = document.currentScript.dataset.folder;
  const get = id => document.getElementById(id);
  const q = get("q"), found = get("found"), results = get("results"), spoil = get("spoil");
  const key = "starfall-story-reveal";
  let reveal = false, loading = false;
  document.documentElement.classList.add("js");

  function norm(text) {
    return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ");
  }
  function search() {
    const words = norm(q.value).trim().split(" ").filter(Boolean);
    const active = words.length > 0;
    if (active && results.hidden) window.scrollTo(0, 0);
    document.body.classList.toggle("searching", active);
    results.hidden = !active;
    results.replaceChildren();
    found.textContent = "";
    if (!active) return;
    if (!window.starfallIndex) {
      found.textContent = "Searching the book…";
      if (loading) return;
      loading = true;
      const index = document.createElement("script");
      index.src = folder + "search.js";
      index.onload = search;
      index.onerror = () => {
        loading = false;
        if (!results.hidden) found.textContent = "Could not open the search index. Clear the search to return to the book.";
      };
      document.head.append(index);
      return;
    }
    for (const row of window.starfallIndex) {
      const text = norm([row.title, row.label, row.opening, reveal ? row.ending : ""].join(" "));
      if (!words.every(word => text.includes(word))) continue;
      const item = document.createElement("li");
      const link = document.createElement("a");
      const label = document.createElement("small");
      link.href = folder + row.href;
      label.textContent = row.label;
      link.append(label, row.title);
      item.append(link);
      results.append(item);
    }
    const n = results.childElementCount;
    found.textContent = n ? (n === 1 ? "1 story matches" : n + " stories match") + " “" + q.value.trim() + "”"
      : "No stories match. Try another word" + (reveal ? "." : ", or reveal endings to search them too.");
  }
  function clearSearch() {
    q.value = "";
    search();
  }
  q.addEventListener("input", search);
  q.addEventListener("keydown", event => { if (event.key === "Escape") clearSearch(); });
  document.addEventListener("keydown", event => {
    if (event.key === "/" && event.target !== q && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      q.focus();
    }
  });
  function setReveal(on) {
    reveal = on;
    spoil.setAttribute("aria-pressed", String(on));
    spoil.textContent = on ? "Hide endings" : "Reveal endings";
    document.querySelectorAll("details.spoil").forEach(el => { el.open = on; });
    if (q.value) search();
  }
  spoil.addEventListener("click", () => {
    setReveal(!reveal);
    try { localStorage.setItem(key, reveal ? "1" : "0"); } catch { /* Storage may be disabled. */ }
  });
  try { if (localStorage.getItem(key) === "1") setReveal(true); } catch { /* Keep endings folded. */ }

  get("print").addEventListener("click", () => window.print());
  let closed = [];
  window.addEventListener("beforeprint", () => {
    closed = document.querySelectorAll("details:not([open])");
    closed.forEach(el => { el.open = true; });
  });
  window.addEventListener("afterprint", () => closed.forEach(el => { el.open = false; }));

  function go() {
    const target = get(location.hash.slice(1));
    if (!target) return;
    if (q.value) clearSearch();
    if (target.matches("details.lesson")) {
      target.closest(".lessons").open = true;
      target.open = true;
    }
    target.scrollIntoView();
  }
  document.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || link.pathname !== location.pathname || !link.hash) return;
    if (q.value) clearSearch();
    if (link.hash === location.hash) go();
  });
  window.addEventListener("hashchange", go);
  if (location.hash) go();
})();
