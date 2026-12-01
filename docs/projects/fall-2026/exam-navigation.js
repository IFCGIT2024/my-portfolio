(() => {
  "use strict";

  const byId = id => document.getElementById(id);
  const sidebar = byId("course-sidebar");
  const toggle = byId("menu-toggle");
  const backdrop = byId("sidebar-backdrop");
  const main = byId("main");
  const media = matchMedia("(max-width: 900px)");
  const outline = byId("course-outline");
  const search = byId("lecture-search");
  let lectures = [];
  let selectLecture;
  let view;
  let selectedRoute;

  function setDrawer(open, returnFocus = true) {
    const wasOpen = document.body.classList.contains("nav-open");
    document.body.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close course navigation" : "Open course navigation");
    backdrop.hidden = !open;
    sidebar.inert = media.matches && !open;
    document.querySelector(".course-page").inert = open;
    document.querySelector(".site-header").inert = open;
    if (open) {
      sidebar.setAttribute("role", "dialog");
      sidebar.setAttribute("aria-modal", "true");
      byId("menu-close").focus();
    } else {
      sidebar.removeAttribute("role");
      sidebar.removeAttribute("aria-modal");
      if (wasOpen && returnFocus && media.matches) toggle.focus();
    }
  }

  function closeAndFocusPage() {
    setDrawer(false, false);
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  toggle.addEventListener("click", () => setDrawer(true));
  byId("menu-close").addEventListener("click", () => setDrawer(false));
  backdrop.addEventListener("click", () => setDrawer(false));
  sidebar.addEventListener("keydown", event => {
    if (!document.body.classList.contains("nav-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setDrawer(false);
    }
    if (event.key !== "Tab") return;
    const focusable = [...sidebar.querySelectorAll("button, a[href], input")]
      .filter(el => !el.disabled && el.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  function syncViewport() {
    const inSidebar = sidebar.contains(document.activeElement);
    setDrawer(false, false);
    document.querySelector(".lecture-picker").open = !media.matches;
    if (inSidebar && media.matches) toggle.focus();
  }
  media.addEventListener("change", syncViewport);
  syncViewport();

  function requestedUnit() {
    const unit = Number(new URLSearchParams(location.search).get("unit"));
    return lectures.some(lecture => lecture.lecture === unit) ? unit : null;
  }

  function unitHref(unit) {
    const url = new URL(location.href);
    if (unit === null) url.searchParams.delete("unit");
    else url.searchParams.set("unit", unit);
    url.hash = view;
    return url.pathname + url.search + url.hash;
  }

  function lectureLabel(lecture) {
    const software = document.body.dataset.course === "2134";
    if (software) return ["L" + lecture.lecture, lecture.title, "Lecture " + lecture.lecture + " · " + lecture.title];
    const [source, title] = lecture.title.split(" · ");
    const number = source.match(/Lecture (\d+)/);
    const short = number ? "L" + number[1] : source.replace("Assembly", "ASM").replace(" supplement", "").replace("Handout", "PDF");
    return [short, title || source, lecture.title];
  }

  function renderOutline() {
    const fragment = document.createDocumentFragment();
    for (const lecture of lectures) {
      const [short, title, full] = lectureLabel(lecture);
      const link = document.createElement("a");
      link.className = "lesson-link";
      link.dataset.unit = String(lecture.lecture);
      link.setAttribute("aria-label", full);
      link.title = full;
      const number = document.createElement("span");
      number.className = "lecture-number";
      number.textContent = short;
      const label = document.createElement("span");
      label.className = "lecture-name";
      label.textContent = title;
      link.append(number, label);
      fragment.append(link);
    }
    outline.replaceChildren(fragment);
    search.disabled = false;
  }

  search.addEventListener("input", () => {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    for (const link of outline.children) {
      const label = (link.title + " " + link.textContent).toLowerCase();
      link.hidden = !terms.every(term => label.includes(term));
      if (!link.hidden) count++;
    }
    byId("outline-empty").hidden = count > 0;
  });

  function setAdjacent(id, lecture) {
    const link = byId(id);
    link.hidden = !lecture;
    if (!lecture) {
      link.removeAttribute("href");
      return;
    }
    link.href = unitHref(lecture.lecture);
    link.querySelector(".page-title").textContent = lectureLabel(lecture)[1];
    link.setAttribute("aria-label", (id === "next-lecture" ? "Next: " : "Previous: ") + lectureLabel(lecture)[2]);
  }

  function currentUnit() {
    if (view === "questions" || view === "answers") {
      return Number(byId("bank-lecture").value) || null;
    }
    if (view === "practice") {
      const checked = byId("lectures").querySelectorAll("input:checked");
      return checked.length === 1 ? Number(checked[0].value) : null;
    }
    return selectedRoute;
  }

  function updateOutline() {
    if (!lectures.length || !view) return;
    const unit = currentUnit();
    for (const link of outline.children) {
      link.href = unitHref(Number(link.dataset.unit));
      if (Number(link.dataset.unit) === unit) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    const index = lectures.findIndex(lecture => lecture.lecture === unit);
    byId("lecture-pagination").hidden = index < 0 || (view === "practice" && byId("setup").hidden);
    byId("all-lectures").href = unitHref(null);
    setAdjacent("previous-lecture", lectures[index - 1]);
    setAdjacent("next-lecture", lectures[index + 1]);

    if (view === "walkthroughs") {
      for (const card of document.querySelectorAll(".lecture-walkthrough")) {
        card.hidden = unit !== null && card.id !== "unit-" + unit;
      }
      byId("walkthrough-intro").hidden = unit !== null;
      byId("foundation-card").hidden = unit !== null;
    }
    if (view === "coverage") {
      for (const card of byId("coverage-topics").children) {
        card.hidden = unit !== null && card.id !== "coverage-unit-" + unit;
      }
      for (const row of byId("coverage-rows").rows) {
        row.hidden = unit !== null && Number(row.dataset.coverageUnit) !== unit;
      }
      byId("coverage-total").rows[0].cells[0].textContent = unit === null ? "Total" : "Course total";
    }
  }

  // Keep the lecture in the address, the sidebar and the two practice tools
  // in sync. A multi-lecture quiz selection belongs to the quiz settings.
  function syncFormScope(fromBank) {
    if (!selectLecture) return;
    const unit = currentUnit();
    selectedRoute = unit;
    history.replaceState(history.state, "", unitHref(unit));
    if (fromBank) {
      // Choosing All in the bank may follow a custom mixed quiz selection.
      // Retain that selection unless the new bank scope is a specific lecture
      // or the previous quiz scope was also a single lecture.
      const checked = byId("lectures").querySelectorAll("input:checked");
      if (unit !== null || checked.length === 1) selectLecture(unit, true);
    } else {
      byId("bank-lecture").value = unit === null ? "all" : String(unit);
    }
    updateOutline();
  }

  document.addEventListener("change", event => {
    if (event.target === byId("bank-lecture")) syncFormScope(true);
    else if (event.target.matches("#lectures input")) syncFormScope(false);
  });

  document.addEventListener("click", event => {
    if (event.target.closest("[data-preset]")) syncFormScope(false);
  });

  // These are ordinary links. Keep the current quiz in memory when navigating
  // within the same page, including when browser storage is unavailable.
  document.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.hasAttribute("data-view")) {
      closeAndFocusPage();
      return;
    }
    if (!selectLecture) return;
    const url = new URL(link.href);
    const local = url.origin === location.origin && url.pathname === location.pathname;
    if (!local || (!url.searchParams.has("unit") && link.id !== "all-lectures")) return;
    const raw = url.searchParams.get("unit");
    const unit = raw === null ? null : Number(raw);
    if (unit !== null && !lectures.some(lecture => lecture.lecture === unit)) return;
    event.preventDefault();
    if (url.href !== location.href) history.pushState(null, "", url);
    selectedRoute = unit;
    selectLecture(unit);
    closeAndFocusPage();
  });

  window.addEventListener("popstate", () => {
    if (!selectLecture) return;
    const unit = requestedUnit();
    if (unit === selectedRoute) return;
    selectedRoute = unit;
    selectLecture(unit);
    setDrawer(false, false);
  });

  function init(courseLectures, onSelectLecture) {
    lectures = courseLectures;
    selectLecture = onSelectLecture;
    selectedRoute = requestedUnit();
    renderOutline();
    updateOutline();
  }

  function setView(nextView) {
    view = nextView;
    document.body.dataset.studyView = view;
    updateOutline();
  }

  window.ExamNavigation = { init, setView, updateOutline };
})();

// Keep the question list in the same order as the saved or shuffled quiz.
window.ExamNavigation.createQuestionJump = function createQuestionJump(select, onJump) {
  let previousIds;

  select.addEventListener("change", () => {
    if (select.selectedIndex >= 0) onJump(select.selectedIndex);
  });

  function label(session, index) {
    const id = session.ids[index];
    const answered = Object.prototype.hasOwnProperty.call(session.responses, id);
    return (index + 1) + " · " + id + (answered ? " · Answered" : "");
  }

  return function update(session) {
    if (session.ids !== previousIds) {
      const choices = document.createDocumentFragment();
      session.ids.forEach((id, index) => choices.append(new Option(label(session, index), id)));
      select.replaceChildren(choices);
      previousIds = session.ids;
    } else {
      const option = select.options[session.index];
      const currentLabel = label(session, session.index);
      if (option.text !== currentLabel) option.text = currentLabel;
    }
    select.selectedIndex = session.index;
  };
};
