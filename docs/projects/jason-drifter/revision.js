(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const details = {
    front: ["Front · Idle", "Both versions use their own mesh and idle. Look at the collar, elbow folds and boot cuffs."],
    rear: ["Rear · Idle", "Look for the broken lower seam and the separation between the sleeves and the back."],
    head: ["Mask · Detail", "Both meshes share the 0.4 idle. Check the aged ivory against the lining and the depth around the eyes."],
    back: ["Jacket · Detail", "Same pose. A dedicated section of the atlas lets the shoulder panel catch the light independently of the sleeves."],
    pocket: ["Fit · Sample 04", "Same quick pose on both meshes. The pocket follows the raised leg more closely. Some folds remain."],
    run: ["Run · Profile", "Each build uses its own run. Watch the head relative to the hips. The 18-sample loop omits the repeated endpoint."],
    stock: ["Swing · One mesh", "Drifter, 0.3 and 0.4 clips on the 0.4 body. Jump to the event and step forward to see the recovery."],
    behind: ["Swing · Rear", "Each build uses its own mesh and clip. The leg still briefly hides part of the prop."],
    side: ["Swing · Profile", "Each build uses its own mesh and clip. The prop appears thin when seen edge-on."]
  };
  const group = get("comparison"), frame = get("frame"), scrub = get("scrub");
  const tabs = [...group.querySelectorAll("[data-view]")];
  let view = "front", index = 0, handle = 0, epoch = 0, n = 1, images = [];
  const fmt = n => String(n).padStart(2, "0");
  function stop() {
    cancelAnimationFrame(handle); handle = 0; get("play").textContent = "Play";
  }
  function show(i) {
    index = (i + n) % n;
    scrub.value = index;
    get("count").textContent = fmt(index) + " / " + fmt(n-1);
    frame.src = images[index].src;
    frame.alt = details[view][0] + (n > 1 ? " · sample " + fmt(index) : "") + ". " + details[view][1];
  }
  function tick(t) {
    const rate = 30 * Number(get("speed").value);
    const i = Math.max(0, Math.floor((t-epoch)*rate/1000)) % n;
    if (index !== i) show(i);
    handle = requestAnimationFrame(tick);
  }
  function play() {
    if (handle) { stop(); return; }
    epoch = performance.now() - index*1000/(30*Number(get("speed").value));
    get("play").textContent = "Pause";
    handle = requestAnimationFrame(tick);
  }
  function select(key) {
    stop();
    const keep = n === 21;
    view = key; n = view==="run" ? 18 : ["stock","side","behind"].includes(view) ? 21 : 1;
    group.classList.toggle("trio", key === "stock");
    get("original").hidden = key !== "stock";
    get("transport").hidden = n === 1;
    get("event").hidden = n !== 21;
    scrub.max = n-1;
    tabs.forEach(t => t.setAttribute("aria-pressed",String(t.dataset.view === key)));
    [get("caption").textContent,get("detail").textContent] = details[key];
    images = Array.from({length:n},(_,i)=>{
      const img = new Image(), name = key + fmt(i);
      img.src = window.frames04 ? window.frames04[name] : "v04/"+name+".webp";
      return img;
    });
    show(keep && n===21 ? index : 0);
  }
  tabs.forEach(t => t.addEventListener("click", ()=>select(t.dataset.view)));
  get("quick").onclick = ()=>{select("stock");group.focus();};
  get("event").onclick = ()=>{stop();show(4);};
  get("play").onclick = play;
  get("prev").onclick = ()=>{stop();show(index-1);};
  get("next").onclick = ()=>{stop();show(index+1);};
  get("speed").onchange = ()=>{if(handle){stop();play();}};
  scrub.oninput = ()=>{stop();show(Number(scrub.value));};
  group.addEventListener("keydown",e=>{
    if (n===1 || e.target.tagName==="SELECT") return;
    if (["ArrowLeft","ArrowRight"].includes(e.key)){
      e.preventDefault();stop();show(index+(e.key==="ArrowLeft"?-1:1));
    } else if (e.code==="Space" && e.target.tagName!=="BUTTON") {
      e.preventDefault();play();
    }
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  select("front");
})();
