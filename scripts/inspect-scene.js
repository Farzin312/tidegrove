// Evaluate this expression after fonts, images and the current interaction settle.
// Reports only element types, CSS classes and measurements. Never reads messages or answers.
(() => {
  const issues = [], notes = [];
  const visible = node => node && node.getClientRects().length && getComputedStyle(node).visibility !== "hidden";
  const rect = node => node.getBoundingClientRect();
  const tag = node => node.tagName.toLowerCase() + Array.from(node.classList, name => "." + name).join("");
  const issue = (code, node) => {
    const { x, y, width, height } = rect(node);
    issues.push({ code, node: tag(node), rect: [x, y, width, height].map(Math.round) });
  };
  const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"]')].filter(visible);
  const root = dialogs.at(-1) || document.body;
  const all = selector => [...root.querySelectorAll(selector)].filter(visible);
  if (root.scrollWidth > root.clientWidth + 2) issue("horizontal overflow", root);
  if (!getComputedStyle(root).getPropertyValue("--color-ink")) issue("missing tokens", root);
  if (root.matches(".starfall")) {
    const head = root.querySelector(".sf-head");
    if (rect(root).width < innerWidth - 3 || rect(root).height < innerHeight - 3 ||
      getComputedStyle(root).position !== "fixed" || (head && getComputedStyle(head).display !== "flex")) issue("adventure styles missing", root);
  }
  for (const node of all(".sf-spread,.journal-drawer__panel,.sf-letter,.sf-head,.sf-byline,.sf-row,.island-kit,.gardener__composer,.sf-play,.sf-hand,.desk-exercise")) {
    if (node.scrollWidth > node.clientWidth + 2) issue("content exceeds frame", node);
  }
  for (const plate of all(".sf-plate,.sf-reveal")) {
    if (plate.querySelector("canvas,.living-guide,.sf-portrait")) issue("actor over painting", plate);
    const art = plate.querySelector("img"), layer = plate.querySelector(".sf-atmosphere");
    if (!art || !art.naturalWidth) issue("missing art", plate);
    if (layer && art && ["width","height","x","y"].some(k => Math.abs(rect(art)[k] - rect(layer)[k]) > 2)) issue("detached atmosphere", plate);
  }
  for (const node of all(".living-guide")) {
    if (!node.querySelector("canvas")) notes.push("Check painted fallback and WebGL availability");
    if (node.parentElement.querySelectorAll(":scope > .living-guide").length > 1) issue("competing speakers", node);
  }
  for (const node of all("canvas")) {
    if (!node.width || !node.height || !rect(node).width || !rect(node).height) issue("empty canvas", node);
  }
  for (const node of all(".sf-atmosphere:is([data-paused=true],[data-calm=true],[data-motion=reduced])")) {
    if (node.getAnimations({subtree:true}).some(a => a.playState === "running")) issue("motion while reading", node);
  }
  for (const stage of all(".sf-duel > .battle-stage")) {
    const { width, height } = rect(stage);
    if (height < Math.min(144, innerHeight * .41)) issue("duel too shallow", stage);
    const { renderer, machine } = stage.dataset;
    const canvas = stage.querySelector("canvas");
    if (machine) {
      if (canvas || renderer) issue("spell renderer in workshop", stage);
      const hand = root.querySelector(".sf-hand");
      if (hand && (hand.dataset.machine !== machine || hand.querySelectorAll(".sf-machine").length !== 3))
        issue("wrong workshop controls", hand);
      if (stage.matches(".sf-workshop-run")) {
        const part = stage.querySelector(machine === "program" ? ".sf-tower" : ".sf-mill");
        if (!part || !part.querySelector(".sf-output-pin")) issue("missing mechanism", stage);
        if (part && machine === "program") for (const reading of part.querySelectorAll("text")) {
          if (rect(reading).height < 8) issue("tower label too small", reading);
        }
        if (stage.dataset.quiet === "true" && stage.getAnimations({subtree:true}).some(a => a.playState === "running"))
          issue("workshop moving in quiet mode", stage);
      }
    } else if (!["webgl","illustrated"].includes(renderer) || !canvas || !visible(canvas)) {
      issue("renderer not ready", stage);
    } else if (Math.abs(rect(canvas).width - width) > 2 || Math.abs(rect(canvas).height - height) > 2) {
      issue("camera surface out of sync", canvas);
    }
    const paper = all(".sf-play")[0];
    if (paper && rect(paper).top < rect(stage).bottom - 2) issue("answer covers arena", paper);
    for (const button of all(".sf-card,.sf-exit button,.sf-skip,.sf-music button")) {
      const box = rect(button);
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!top || !button.contains(top)) issue("control obscured", button);
    }
    for (const action of all(".sf-reading + .sf-row .sf-primary,.sf-cast-row .sf-primary")) {
      const box = rect(action);
      if (paper && (box.bottom > rect(paper).bottom + 2 || box.top < rect(paper).top - 2))
        issue("primary action out of view", action);
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!hit || !action.contains(hit)) issue("primary action obscured", action);
    }
    const wheel = all(".sf-dial[data-lamps] .sf-wheel")[0], reading = all(".sf-turn .sf-reading")[0];
    if (wheel && reading && !reading.scrollTop && all(".sf-lamp").length <= 9 &&
        innerWidth >= 320 && (innerHeight >= 568 || innerWidth >= 820 && innerHeight >= 380) &&
        rect(wheel).bottom > rect(reading).bottom + 2) issue("lamp count clipped", wheel);
  }
  const controls = all("button,a[href],summary,select,textarea").filter(node => !node.closest("nextjs-portal"));
  for (const node of controls) {
    const { left, right, width, height } = rect(node);
    if (left < -2 || right > innerWidth + 2) issue("control clipped", node);
    if (width < 43.5 || height < 43.5) issue("small target", node);
  }
  const hud = all(".island-key,.island-quest,.island-lens,.sf-combatant,.sf-exit,.sf-hand,.sf-intent,.sf-play,.sf-flourish,.sf-music[data-battle=true],.sf-skip");
  for (const [i, a] of hud.entries()) for (const b of hud.slice(i + 1)) {
    if (a.contains(b) || b.contains(a)) continue;
    const r = rect(a), s = rect(b);
    if (Math.min(r.right,s.right) - Math.max(r.left,s.left) > 3 && Math.min(r.bottom,s.bottom) - Math.max(r.top,s.top) > 3)
      issue("overlaps " + tag(b), a);
  }
  return { viewport: [innerWidth, innerHeight], surface: tag(root), controls: controls.length, issues, notes };
})()
