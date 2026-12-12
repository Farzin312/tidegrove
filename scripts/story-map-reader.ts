export const css = `
:root{--serif:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,"Times New Roman",serif;--sans:"Avenir Next","Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}[hidden]{display:none!important}
html{background:var(--color-bg);color:var(--color-ink);font:1.0625rem/1.65 var(--serif);-webkit-text-size-adjust:100%;text-size-adjust:100%}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
body{margin:0;overflow-wrap:anywhere}
img{max-width:100%;height:auto;display:block}
a{color:var(--color-accent-frost);text-decoration-thickness:1px;text-underline-offset:.18em}
a:hover{color:var(--color-wax)}
:focus-visible{outline:3px solid var(--color-brass);outline-offset:2px}
.vh{position:absolute;width:0;height:0;overflow:hidden;clip-path:inset(50%)}
.skip{position:absolute;left:.5rem;top:-3rem;background:var(--color-ink);color:var(--color-surface);padding:.5rem .8rem;z-index:20}
.skip:focus{top:.5rem}
html:not(.js) .js-only{display:none}
.bar{position:sticky;top:0;z-index:10;display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .9rem;padding:.55rem max(1rem,calc(50% - 36rem));background:var(--color-surface);border-bottom:1px solid var(--color-line);font-family:var(--sans);font-size:.9rem}
.brand{font:600 1.1rem var(--serif);letter-spacing:.06em;color:var(--color-ink);text-decoration:none;margin-right:auto}
.find{flex:1 1 14rem;min-width:0;order:5}
@media (min-width:760px){.find{order:0;flex:0 1 18rem}}
.find input{width:100%;font:inherit;padding:.4rem .7rem;border:1px solid var(--color-line);background:var(--color-bg);color:var(--color-ink)}
button{font:inherit;color:var(--color-ink);background:transparent;border:1px solid var(--color-line);padding:.35rem .8rem;cursor:pointer}
.bar a,.bar button,.find input{min-height:44px}
.bar a{display:flex;align-items:center}
@media(max-width:759px){
.bar{position:static;display:grid;grid-template-columns:1fr auto auto;gap:.35rem .55rem}
.bar .find{grid-row:2;grid-column:1/3}
.bar .find input{padding-inline:.45rem}
.bar #spoil{grid-row:2;grid-column:3}
.bar #print{justify-self:end}
.bar button{padding-inline:.6rem}
}
@media(min-width:760px){.contents,#story{scroll-margin-top:5rem}}
button:hover,button[aria-pressed=true]{background:var(--color-ink);color:var(--color-surface);border-color:var(--color-ink)}
.found{font:.85rem var(--sans);color:var(--color-ink-soft)}
.found:not(:empty){padding-top:.6rem}
main{max-width:74rem;margin:0 auto;padding:0 1rem 3rem}
.searching .reading{display:none}
.kicker{margin:0;font:600 .85rem/1.3 var(--sans);letter-spacing:.16em;text-transform:uppercase;color:var(--color-wax)}
h1,h2{font-weight:600;line-height:1.15;margin:0}
.hero{display:grid;gap:1.4rem;padding:1.4rem 0 2rem}
@media (min-width:900px){.hero{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:start;gap:2.5rem;padding-top:2.2rem}}
.painting{margin:0;background:var(--color-surface);padding:.6rem;border:1px solid var(--color-line);box-shadow:0 1px 0 var(--color-line),0 12px 30px var(--color-shadow-soft)}
.painting img{width:100%;aspect-ratio:3/2;object-fit:cover}
.painting figcaption{font:italic .85rem var(--serif);color:var(--color-ink-soft);text-align:center;padding-top:.45rem}
h1{font-size:clamp(2.6rem,9vw,4.4rem);letter-spacing:.02em;margin:.2rem 0 .1rem}
.sub{margin:0 0 1rem;font-style:italic;color:var(--color-ink-soft);font-size:1.1rem}
.quote{margin:0 0 1.3rem;padding:.2rem 0 .2rem 1rem;border-left:3px solid var(--color-wax);font-size:1.1rem}
.quote p{margin:0}.quote p::before{content:"“"}.quote p::after{content:"”"}
.quote footer{margin-top:.4rem;font:.85rem var(--sans);color:var(--color-ink-soft)}
ol.chapters,ol.parts,ol.realm-list{list-style:none;margin:0;padding:0}
.chapters li+li{border-top:1px dotted var(--color-line)}
.chapters a{display:grid;grid-template-columns:2rem 1fr;column-gap:.4rem;padding:.42rem 0;text-decoration:none;color:var(--color-ink)}
.chapters b{grid-row:span 2;font:600 1.25rem var(--serif);color:var(--color-wax)}
.chapters small{font:.85rem var(--sans);color:var(--color-ink-soft)}
.chapters a:hover span{text-decoration:underline}
.contents{background:var(--color-surface);border:1px solid var(--color-line);padding:1.2rem 1.2rem 1rem;margin-bottom:2.5rem}
.contents h2{font-size:1.5rem}.note{margin:.3rem 0 1rem;color:var(--color-ink-soft);font-size:.9rem}
.parts{display:grid;gap:.2rem 2rem}
@media (min-width:760px){.parts{grid-template-columns:1fr 1fr}}
.parts>li>a{display:grid;grid-template-columns:2.4rem 1fr auto;gap:.4rem;align-items:baseline;min-height:44px;padding:.5rem 0;text-decoration:none;color:var(--color-ink);border-bottom:1px dotted var(--color-line)}
.parts b{font:600 .9rem var(--serif);color:var(--color-wax)}.parts small{font:.85rem var(--sans);color:var(--color-ink-soft)}
.realm-list{columns:3 16rem;column-gap:1.5rem;font-size:.9rem}.realm-list li{break-inside:avoid;padding:.08rem 0}.realm-list small{font:.85rem var(--sans);color:var(--color-ink-soft)}
.part-head{max-width:40rem;margin:1.5rem auto 1.6rem;text-align:center}
.part-head h1{font-size:clamp(1.8rem,5vw,2.5rem);margin:.25rem 0 .5rem}
.part-head h1::after{content:"";display:block;width:4rem;height:2px;background:var(--color-wax);margin:.6rem auto 0}
.part-head p:not(.kicker){margin:0;color:var(--color-ink-soft);font-style:italic}
.entry{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:.4rem 2rem;background:var(--color-surface);border:1px solid var(--color-line);padding:1.2rem;margin:0 auto 1.4rem;max-width:62rem;scroll-margin-top:4.5rem}
@media (min-width:820px){.entry{grid-template-columns:minmax(0,1fr) 19rem;padding:1.6rem 1.8rem}.entry>header{grid-column:1}.entry>.art{grid-column:2;grid-row:1/span 2}.entry>.body{grid-column:1}.entry.bare{grid-template-columns:minmax(0,1fr)}}
.entry h1,.entry h2{font-size:clamp(1.35rem,4vw,1.75rem);margin:.2rem 0 .3rem}
.cast,.opens,.teach,.related,.aside{font:.85rem/1.5 var(--sans);color:var(--color-ink-soft);margin:.25rem 0}
.cast span,.opens span,.teach span,.related span,.aside span,.win span{font-weight:600;text-transform:uppercase;letter-spacing:.1em;font-size:.85rem;color:var(--color-wax);margin-right:.35rem}
.related{display:grid;grid-template-columns:minmax(0,1fr);gap:.3rem 1.2rem}
.entry>*,.related,.related a{min-width:0;overflow-wrap:anywhere}
@media(min-width:600px){.related{grid-template-columns:repeat(2,minmax(0,1fr))}}
.related span{grid-column:1/-1}
.related a{display:block;min-height:44px;padding:.32rem 0;border-top:1px dotted var(--color-line);text-decoration:none;font:1rem/1.3 var(--serif)}
.related a:hover,.related a:focus-visible{text-decoration:underline}
.related small{display:block;font:.85rem/1.4 var(--sans);color:var(--color-ink-soft)}
.aside a,.opens a{display:inline-flex;align-items:center;max-width:100%;min-height:44px}
.art{margin:0}.art img{width:100%;aspect-ratio:3/2;object-fit:cover;border:1px solid var(--color-line);background:var(--color-bg)}
.art.square img{aspect-ratio:1;max-width:11rem;margin:0 auto}
.triptych{display:grid;grid-template-columns:repeat(3,1fr);gap:.3rem}.triptych img{aspect-ratio:1}
.body .beat{font:600 .85rem var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--color-ink-soft);margin:1.1rem 0 .25rem}
.body p{margin:.3rem 0;max-width:40rem}
.lede{font-size:1.1rem}
.chapter .lede::first-letter{float:left;font-size:3.3em;line-height:.85;padding:.05em .1em 0 0;color:var(--color-wax);font-weight:600}
details>summary{cursor:pointer}
.spoil{margin-top:.9rem;border-top:1px dotted var(--color-line);padding-top:.5rem}
.spoil>summary{min-height:44px;font:600 .9rem var(--sans);color:var(--color-accent-frost);padding:.55rem 0}
.spoil>summary small,.lessons>summary small{font-weight:400;color:var(--color-ink-soft);border:1px solid var(--color-line);border-radius:999px;padding:0 .45rem;margin-left:.3rem}
.choices{padding-left:1.2rem;margin:.3rem 0}.choices li{margin:.5rem 0}.choices strong{color:var(--color-ink)}
.teach{margin-top:1rem}
.lessons{margin-top:1rem;border-top:1px solid var(--color-line)}
.lessons>summary{font:600 1rem var(--sans);color:var(--color-accent-frost);padding:.7rem 0}
.lesson{border-bottom:1px dotted var(--color-line);scroll-margin-top:4.5rem}
.lesson>summary{padding:.45rem 0;list-style-position:outside;margin-left:1.1rem}
.lesson>summary b{font:600 .85rem var(--sans);color:var(--color-wax);margin-right:.35rem}
.lesson>div{padding:0 0 .7rem 1.1rem}
.win{font-style:italic}.win span{font-style:normal}
.colophon{text-align:center;font:italic .85rem var(--serif);color:var(--color-ink-soft);border-top:1px solid var(--color-line);padding:1.5rem 1rem 2.5rem}
.start,.jumps{display:flex;align-items:center;gap:.3rem 1.2rem;flex-wrap:wrap}
.start a,.jumps a,.realm-list a,.pager a,.part-head a{min-height:44px;display:flex;align-items:center}
.start a:first-child{background:var(--color-accent-frost);color:var(--color-surface);padding:.4rem 1rem;text-decoration:none}
.jumps{justify-content:center;margin:-.6rem auto 1rem;max-width:62rem;font-size:.9rem}
.chapters{columns:2 20rem;column-gap:2rem}.chapters li{break-inside:avoid}
.realm-list a{justify-content:space-between;gap:.5rem;border-bottom:1px dotted var(--color-line)}
.part-head a{justify-content:center}
.pager{display:grid;grid-template-columns:1fr auto 1fr;gap:1rem;align-items:center;max-width:62rem;margin:auto;border-top:3px double var(--color-line);padding-top:.8rem}
.pager a{grid-column:2;grid-row:1;flex-direction:column;justify-content:center}
.pager [rel=prev]{grid-column:1;align-items:start}
.pager [rel=next]{grid-column:3;align-items:end;text-align:right}
.pager small,#results small{font:.85rem var(--sans);color:var(--color-ink-soft)}
#results,.found{max-width:45rem;margin:auto;padding:0;list-style:none}
#results a{display:block;padding:.65rem 0;border-bottom:1px dotted var(--color-line)}
#results small{display:block}
@media (max-width:520px){.pager{grid-template-columns:1fr 1fr}.pager a:not([rel]){grid-column:1/-1;grid-row:2}.pager [rel=next]{grid-column:2}}
@media print{
html{background:transparent;font-size:11pt}.bar,.skip,.found,.start,.js-only,.jumps,.pager,#results{display:none!important}
main{max-width:none;padding:0}.entry,.contents,.painting{background:transparent;box-shadow:none}
.entry{break-inside:avoid-page;border-color:var(--color-line-strong)}.lesson{break-inside:avoid}.searching .reading{display:block}.art img{max-height:2.6in;width:auto}
a{color:inherit;text-decoration:none}details>summary{list-style:none}.spoil>summary small{display:none}
}
`;


// A classic script can load the index from disk without a server or fetch().
export const script = String.raw`(() => {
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
`;
