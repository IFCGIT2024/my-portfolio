(() => {
  "use strict";
  const D = window.JavaDrills, T = window.JavaTasks;
  const $ = id => document.getElementById(id);
  const el = (type, text, style) => {
    const node = document.createElement(type);
    if (style) node.className = style;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function options(node, values) {
    Object.entries(values).forEach(([key, label]) => node.add(new Option(label, key)));
  }
  const icons = {
    Debugging: "M6 10h12v6a6 6 0 0 1-12 0zM9 10V8a3 3 0 0 1 6 0v2M7 3l3 3m7-3-3 3M3 8l3 3m15-3-3 3M2 15h4m12 0h4M3 21l4-3m14 3-4-3M12 14v7",
    Tracing: "M6 3v12a5 5 0 0 0 5 5h8m-3-3 3 3-3 3M6 14a6 6 0 0 1 6-6h7m-3-3 3 3-3 3",
    Contracts: "M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6",
    Testing: "M8 3h8M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
    Design: "M8 3h8v6H8zM3 15h7v6H3zM14 15h7v6h-7zM12 9v3m-6 3v-3h12v3"
  };
  const groups = Object.keys(icons);
  const selectors = {loop:D.loops, variables:[1,2,3,4,5,6], methods:[1,2], operation:D.operations, bug:D.bugs};
  const params = new URLSearchParams(location.search);
  const fields = Object.keys(selectors);
  for (const [key, values] of Object.entries(selectors)) {
    const node = $(key);
    node.add(new Option("Any", "auto"));
    options(node, Array.isArray(values) ? Object.fromEntries(values.map(v => [v,v])) : values);
    if ([...node.options].some(opt => opt.value === params.get(key))) node.value = params.get(key);
  }
  if (["easy","medium","hard"].includes(params.get("level"))) $("level").value = params.get("level");
  $("seed").value = params.has("seed") ? Number(params.get("seed")) >>> 0 : 19952;
  const tabButtons = {};
  for (const group of groups) {
    const button = el("button");
    button.type = "button";
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[group] + '"/></svg>';
    button.append(group);
    button.onclick = () => choose(recent[group] || tasks.find(t => t.group === group).id);
    tabButtons[group] = button;
    $("groups").append(button);
  }
  let p, tasks, q, settings, displayed, choices, graded;
  const recent = {};
  const reviewed = new Set();
  const randomSeed = () => Math.floor(Math.random() * 4294967296);
  function configure(changed) {
    const one = $("methods"), loop = $("loop"), bug = $("bug");
    if (bug.value === "argument" && one.value !== "2") {
      if (changed === "methods") bug.value = "auto";
      else one.value = "2";
    }
    if (bug.value === "skipped" && !["while","for"].includes(loop.value)) {
      if (changed === "loop") bug.value = "auto";
      else loop.value = "for";
    }
    $("level-note").textContent = {
      easy:"Easy uses one comparison and no penalty. By default, practise counting or adding.",
      medium:"Medium mixes strict and inclusive comparisons, starting totals, reverse loops and penalties.",
      hard:"Hard combines two comparisons with short-circuit evaluation, penalties and longer inputs."
    }[$("level").value];
  }
  for (const key of fields) $(key).onchange = () => configure(key);
  function toggleSettings(open) {
    $("settings").hidden = !open;
    $("customize").setAttribute("aria-expanded", String(open));
  }
  $("customize").onclick = () => toggleSettings($("settings").hidden);
  $("reset").onclick = () => { fields.forEach(k => $(k).value = "auto"); configure(); };
  $("level").onchange = () => {configure(); if ($("settings").hidden) fresh();};
  $("settings").onsubmit = event => {event.preventDefault(); fresh(false);};
  $("new").onclick = () => fresh();
  function fresh(roll = true, initial) {
    configure();
    if (roll) $("seed").value = randomSeed();
    settings = {seed: Number($("seed").value), level: $("level").value};
    for (const key of fields) if ($(key).value !== "auto") settings[key] = $(key).value;
    p = D.generate(settings);
    reviewed.clear();
    tasks = T.build(p);
    toggleSettings(false);
    choose(initial || q?.id);
    $("announce").textContent = "Program " + p.seed + ". " + q.title + ".";
  }
  function updateAddress() {
    const query = new URLSearchParams({...settings, drill:q.id});
    try { history.replaceState(null,"","?" + query); } catch { /* local file preview */ }
  }
  function choose(id) {
    q = tasks.find(t => t.id === id) || tasks[0];
    recent[q.group] = q.id;
    graded = false;
    updateAddress();
    for (const name of groups) tabButtons[name].setAttribute("aria-pressed", String(q.group === name));
    const nav = $("groups"), current = tabButtons[q.group];
    if (current.offsetLeft < nav.scrollLeft + nav.offsetLeft ||
        current.offsetLeft + current.offsetWidth > nav.scrollLeft + nav.offsetLeft + nav.clientWidth) {
      nav.scrollLeft = current.offsetLeft - nav.offsetLeft - 15;
    }
    $("drill").replaceChildren();
    for (const name of groups) {
      const block = el("optgroup");
      block.label = name;
      for (const t of tasks.filter(item => item.group === name))
        block.append(new Option(t.title + (reviewed.has(t.id) && t.id !== q.id ? "  ✓" : ""), t.id));
      $("drill").append(block);
    }
    $("drill").value = q.id;
    $("question-label").textContent = q.group;
    score();
    $("brief").hidden = !["bug","blank"].includes(q.view);
    $("brief").textContent = p.brief;
    $("prompt").textContent = q.prompt;
    $("call").hidden = !q.snippet || q.view === "hidden";
    $("call").textContent = q.snippet || "";
    $("hint").hidden = true;
    $("hint").textContent = q.hint;
    $("hint-btn").textContent = "Hint";
    $("feedback").hidden = true;
    $("feedback").replaceChildren();
    $("walk").open = false;
    $("walk").hidden = q.view !== "code";
    $("walk").querySelector("summary").textContent = "Walk through the code";
    $("steps").replaceChildren();
    ["hint-btn","check","reveal"].forEach(k => $(k).hidden = false);
    ["next","retry"].forEach(k => $(k).hidden = true);
    showSource();
    drawAnswers();
  }
  function score() {
    $("score").textContent = reviewed.size + " of " + tasks.length + " reviewed";
  }
  $("drill").onchange = event => choose(event.target.value);
  $("mix").onclick = () => {
    let pool = tasks.filter(t => t !== q && !reviewed.has(t.id));
    if (!pool.length) pool = tasks.filter(t => t !== q);
    choose(pool[Math.floor(Math.random()*pool.length)].id);
  };
  function focusExercise() {
    $("drill").focus({preventScroll:true});
    document.querySelector(".workspace").scrollIntoView({block:"start"});
  }
  $("next").onclick = () => {choose(tasks[(tasks.indexOf(q)+1)%tasks.length].id);focusExercise();};
  $("retry").onclick = () => {choose(q.id);$("drill").focus();};
  $("hint-btn").onclick = () => {
    $("hint").hidden = !$("hint").hidden;
    $("hint-btn").textContent = $("hint").hidden ? "Hint" : "Hide hint";
  };
  function tokens(node, line) {
    const words = /\b(?:public|private|static|int|boolean|if|else|return|for|while|do|break|throw|new|null)\b|\b\d+\b|\b\w+(?=\()/g;
    let end = 0;
    for (const token of line.matchAll(words)) {
      node.append(line.slice(end,token.index));
      end = token.index + token[0].length;
      node.append(el("span",token[0], /\d/.test(token[0]) ? "num" : line[end] === "(" ? "fn" : "kw"));
    }
    node.append(line.slice(end));
  }
  function showSource() {
    const area = $("source");
    area.replaceChildren();
    $("file").textContent = "Practice.java";
    $("meta").textContent = "#" + p.seed + " · " + D.loops[p.loop] + " · " + p.methods +
      (p.methods === 1 ? " method" : " methods");
    let code = q.view === "bug" ? p.bugCode : q.source || p.code;
    if (q.view === "contract" || q.id === "signature") {
      displayed = p.doc + (q.id === "signature" ? "" : "\n" + p.signature);
      $("file").textContent = "Method contract";
      area.append(el("pre",p.doc,"exhibit comment"));
      if (q.view === "contract") area.append(el("pre",p.signature,"exhibit"));
    } else if (q.id === "visibility") {
      $("file").textContent = "Public API design";
      displayed = "public class Practice {\n    ___ static int " + p.name + "(int[] " + p.param +
        ") { … }\n\n    ___ static boolean qualifies(int value, int cutoff) { … }\n}";
      area.append(el("pre",displayed,"exhibit"));
    } else {
      displayed = code;
      const lines = el("div",undefined,"lines");
      code.split("\n").forEach((line,i) => {
        const row = el("div",undefined,"line");
        row.dataset.line = i+1;
        tokens(row, line);
        lines.append(row);
      });
      area.append(lines);
    }
    area.scrollLeft = 0;
  }
  async function copy(text, button) {
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
      setTimeout(() => {button.textContent = original;},1400);
    } catch { window.prompt("Copy the text below", text); }
  }
  $("copy").onclick = () => copy(displayed, $("copy").querySelector("span"));
  $("share").onclick = () => copy(location.href, $("share"));

  function dropdown(label, values) {
    const select = el("select");
    select.setAttribute("aria-label", label);
    select.required = true;
    select.add(new Option("Choose…",""));
    values.forEach(v => select.add(new Option(v,v)));
    return select;
  }
  function table(headings, rows) {
    const t = el("table"), top = t.createTHead().insertRow();
    headings.forEach(h => top.append(el("th",h)));
    const body = t.createTBody();
    rows.forEach(row => {
      const tr = body.insertRow();
      row.forEach(cell => tr.insertCell().append(cell));
    });
    return t;
  }
  function drawAnswers() {
    const area = $("answers");
    area.replaceChildren();
    if (q.kind === "trace") {
      area.append(table(["Index","Value","Branch",p.total],p.trace.map(r => {
        const number = el("input");
        number.type = "number"; number.required = true; number.step = "1";
        number.setAttribute("aria-label",p.total + " after index " + r.index);
        return [r.index, r.value, dropdown("Decision at index " + r.index,["true","false"]), number];
      })));
      return;
    }
    if (q.kind === "match") {
      const tags = q.pairs.map(pair => pair[0]);
      choices = D.shuffle(q.pairs,D.random(p.seed+22));
      choices.forEach(([tag,description], i) => {
        const label = el("label",description,"match");
        label.append(dropdown("Tag for description " + (i+1),tags));
        area.append(label);
      });
      return;
    }
    choices = T.choices(q,p.seed);
    choices.forEach((choice,i) => {
      const label = el("label",undefined,"answer");
      const radio = el("input",undefined,"sr");
      radio.name = "choice"; radio.type = "radio"; radio.value = i; radio.required = true;
      const key = el("span","ABCD"[i],"key");
      key.setAttribute("aria-hidden","true");
      const asCode = /^(@|\/\*|assert|public static|if \(|new int|return |boolean )|\(new int|\(null\)/.test(choice.text);
      label.append(radio,key,el("span",choice.text,"choice" + (asCode ? " code-choice" : "")));
      area.append(label);
    });
  }
  function walk() {
    const box = $("steps");
    box.replaceChildren(el("pre",p.call));
    const compound = p.second !== null;
    const headings = ["Index","Value",...(compound ? ["First","Second"] : []),"Branch","Before","After"];
    box.append(table(headings,p.trace.map(t => [t.index,t.value,
      ...(compound ? [String(t.first),t.second === null ? "skipped" : String(t.second)] : []),
      String(t.pass),t.before,t.after])));
    if (compound) box.append(el("p","Java skips the second comparison of && when the first is false."));
    box.append(el("p","The null guard is false. The loop visits " + p.length +
      " elements and the method returns " + p.result + "."));
  }
  $("walk").ontoggle = () => { if ($("walk").open && !$("steps").childElementCount) walk(); };
  function feedback(reveal) {
    if (graded) return;
    graded = true;
    const area = $("answers"), response = $("feedback");
    let ok = true;
    const expected = [];
    if (q.kind) {
      const key = q.kind === "trace" ? p.trace.flatMap(t => [String(t.pass),String(t.after)]) : choices.map(pair => pair[0]);
      area.querySelectorAll("input,select").forEach((input,i) => {
        if (input.value !== key[i]) {
          ok = false;
          if (!reveal) input.classList.add("invalid");
        }
        input.disabled = true;
      });
      if (q.kind === "match") expected.push(el("pre",choices.map(pair => pair.join(" ")).join("\n"),"example"));
    } else {
      area.querySelectorAll(".answer").forEach((label,i) => {
        const input = label.querySelector("input");
        if (choices[i].correct) {
          ok = input.checked;
          label.classList.add("good");
          expected.push(el("strong","Answer " + "ABCD"[i] + ". "));
        } else if (input.checked) label.classList.add("wrong");
        input.disabled = true;
      });
    }
    response.className = reveal ? "" : ok ? "good" : "wrong";
    response.append(el("strong",reveal ? "Worked answer" : ok ? "Correct" : "Review this answer"));
    const explanation = el("p");
    explanation.append(...expected,q.explanation);
    response.append(explanation);
    if (q.view === "bug") {
      const d = p.diagnosis;
      $("source").querySelector('[data-line="' + d.line + '"]').classList.add("fault");
      response.append(el("pre","Line " + d.line + " · " + D.bugs[p.bug] + "\n" + d.fix,"example"));
      if (p.witness) {
        const w = p.witness;
        response.append(el("pre",w.call + "\nExpected  " + w.result + "\nActual    " + w.bugResult,"example"));
      }
      $("walk").hidden = false;
      $("walk").querySelector("summary").textContent = "See the corrected method";
      $("steps").replaceChildren(el("pre",p.code,"example"));
    } else if (q.kind === "trace") {
      walk();
      response.append($("steps").querySelector("table").cloneNode(true));
    } else if (q.view === "blank" || q.view === "contract" || q.view === "hidden") {
      $("walk").hidden = false;
      $("walk").querySelector("summary").textContent = "See the complete method";
      $("steps").replaceChildren(el("pre",p.code,"example"));
    }
    reviewed.add(q.id); score();
    $("hint").hidden = true;
    ["hint-btn","check","reveal"].forEach(k => $(k).hidden = true);
    ["next","retry","feedback"].forEach(k => $(k).hidden = false);
    response.focus({preventScroll:true});
    if ($("next").getBoundingClientRect().bottom > innerHeight)
      $("next").scrollIntoView({block:"end"});
  }
  $("attempt").onsubmit = event => {event.preventDefault();feedback(false);};
  $("reveal").onclick = () => feedback(true);
  fresh(false, params.get("drill"));
})();
