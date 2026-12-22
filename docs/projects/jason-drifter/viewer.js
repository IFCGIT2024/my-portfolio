(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const frame = byId("frame");
  const buttons = Array.from(document.querySelectorAll("[data-view]"));
  const play = byId("play");
  const scrub = byId("scrub");
  const counter = byId("count");
  const event = byId("event");
  const labels = ["0.2 · Original", "0.3 · Revised"];
  const views = {
    idle: {
      title: "Idle stance",
      note: byId("note").textContent,
      alt: frame.alt
    },
    back: {
      title: "Rear view",
      note: "The game camera usually sees the back. Follow the centre seam down to the hem and compare the space between the sleeves and the hips.",
      alt: "Rear views of both jackets. The revised hem fans out farther around the legs."
    },
    coat: {
      title: "Pocket detail",
      note: "Both poses use the same quick attack. On the left the trousers cover the pocket. On the right the flap stays visible, though its lower edge still folds.",
      alt: "Close view of a lifted knee and coat pocket at the same point in a quick attack."
    },
    stride: {
      title: "Forward run",
      note: "Watch the gap between the chin and chest. The revised run keeps the head higher while the feet land at the same time. Playback is slowed for inspection.",
      alt: "Side views of a run. The figure on the right holds the torso more upright.",
      frames: 18, start: 4
    },
    swing: {
      title: "Quick melee",
      note: "Both sides use the 0.3 model. Jump to the attack frame to compare the original left fist with the revised right-hand motion. The game event stays on the same frame. Playback is slowed.",
      alt: "Original and optional quick attack clips on the same model, aligned by frame.",
      frames: 21, start: 4, labels: ["Stock clip", "Quick Swing"]
    }
  };
  const pad = value => String(value).padStart(2, "0");
  const source = name => "media/" + name + ".webp";
  const cache = new Map();
  let current = "idle";
  let index = 0;
  let timer = null;

  function pause() {
    clearInterval(timer);
    timer = null;
    play.textContent = "Play";
  }

  function present(position) {
    index = position;
    const view = views[current];
    const sequence = cache.get(current);
    const src = view.frames ? sequence[index].src : source(current);
    if (frame.getAttribute("src") !== src) frame.src = src;
    frame.alt = view.alt;
    if (!view.frames) return;
    scrub.value = index + 1;
    counter.value = pad(index + 1) + " / " + view.frames;
    scrub.setAttribute("aria-valuetext", "Frame " + (index + 1) + " of " + view.frames);
  }

  function select(key) {
    pause();
    current = key;
    const view = views[key];
    buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === key)));
    [byId("left").textContent, byId("right").textContent] = view.labels || labels;
    byId("transport").hidden = !view.frames;
    event.hidden = key !== "swing";
    if (view.frames) {
      scrub.max = view.frames;
      if (!cache.has(key)) {
        const sequence = Array.from({length: view.frames}, (_, i) => {
          const image = new Image();
          image.src = source(key + "-" + pad(i));
          return image;
        });
        cache.set(key, sequence);
      }
    }
    byId("topic").textContent = view.title;
    byId("note").textContent = view.note;
    present(view.start || 0);
  }
  buttons.forEach(button => button.addEventListener("click", () => select(button.dataset.view)));
  play.addEventListener("click", () => {
    if (timer !== null) return pause();
    play.textContent = "Pause";
    timer = setInterval(() => {
      const next = (index + 1) % views[current].frames;
      const image = cache.get(current)[next];
      if (image.complete && image.naturalWidth) present(next);
      else if (image.complete) {
        pause();
        byId("note").textContent = "A frame could not be loaded. Refresh the page to try again.";
      }
    }, 100);
  });
  scrub.addEventListener("input", () => { pause(); present(Number(scrub.value) - 1); });
  event.addEventListener("click", () => { pause(); present(views.swing.start); });
  byId("quick").addEventListener("click", () => { select("swing"); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
})();
