'use strict';
(() => {
  const { chapters, lessons, skills, exam } = systemsCourse;
  const { sections, outcomes } = systemsGuide;
  const byId = new Map(lessons.map((lesson, i) => [lesson.id, i]));
  const key = 'csci2122.systems-lab.v1';
  const $ = id => document.getElementById(id);
  const app = $('app');
  let saved = {};
  let storageOK = true;
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch { storageOK = false; }
  function record(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }
  const state = {
    last: byId.has(saved.last) ? saved.last : null,
    attempts: record(saved.attempts), mastered: record(saved.mastered),
    notes: record(saved.notes), examAnswers: record(saved.examAnswers),
    submitted: saved.submitted === true
  };
  const html = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const portfolioBase = document.documentElement.dataset.portfolioBase || '../';
  const project = path => portfolioBase + path;
  function save(changedSkill) {
    try {
      const latest=record(JSON.parse(localStorage.getItem(key) || '{}')).mastered;
      if (latest) {
        const mastered={...record(latest)};
        if (changedSkill !== undefined) mastered[changedSkill]=state.mastered[changedSkill];
        state.mastered=mastered;
      }
      localStorage.setItem(key, JSON.stringify(state));
    } catch { storageOK = false; }
    if (!storageOK) $('storage-status').textContent = 'Progress available for this session';
  }
  function route() {
    const [id, tab, part] = location.hash.slice(1).split('/');
    if (!id) return {id:'course'};
    if (['course','checklist','exam','practice','review'].includes(id)) return { id, tab };
    if (id === 'section') {
      const section = Number(tab) - 1;
      return Number.isInteger(section) && sections[section] ? { id, section, activity:part==='activity' } : { id: 'course' };
    }
    const lesson = byId.has(id) ? id : state.last;
    return lesson ? { id: lesson, tab: tab === 'practice' ? 'practice' : 'lesson' } : { id: 'course' };
  }
  function lessonLink(id, text, cls = '') {
    return '<a class="'+cls+'" href="#'+id+'">'+html(text)+'</a>';
  }
  function heading(kicker, title, description) {
    return '<header class="page-heading"><p class="eyebrow">'+html(kicker)+'</p><h1 tabindex="-1">'+html(title)+'</h1><p class="page-description">'+html(description)+'</p></header>';
  }
  function progress() {
    const count = lessons.filter(l => state.attempts[l.id] === l.answer).length;
    $('progress').max = lessons.length;
    $('progress').value = count;
    $('progress-text').textContent = count+' of '+lessons.length+' lesson checks correct';
  }
  function outline() {
    const term = $('search').value.trim().toLowerCase();
    const { id, section } = route();
    if (id === 'course') $('course-home').setAttribute('aria-current', 'page');
    else $('course-home').removeAttribute('aria-current');
    const activeChapter = id === 'section' ? section : lessons[byId.get(id)]?.chapter;
    const parts = chapters.map((title, n) => {
      const sectionText = [title, sections[n].question, ...sections[n].targets.map(target => target[0])].join(' ').toLowerCase();
      const matchesSection = sectionText.includes(term);
      const hits = lessons.filter(l => l.chapter === n && (title+' '+l.title+' '+l.source+' '+l.intro+' '+l.overview).toLowerCase().includes(term));
      if (!hits.length && !matchesSection) return '';
      const open = term || activeChapter === n;
      const current = id === 'section' && section === n ? 'aria-current="page"' : '';
      const front = '<a class="lesson-link section-front" href="#section/'+(n+1)+'" '+current+'>Section overview</a>';
      return '<details class="chapter" '+(open?'open':'')+'><summary><span class="chapter-number">'+String(n+1).padStart(2,'0')+'</span><span>'+html(title)+'</span></summary><div class="chapter-lessons">'+front+hits.map(l =>
        '<a class="lesson-link" href="#'+l.id+'" '+(l.id===id?'aria-current="page"':'')+'>'+html(l.title)+(state.attempts[l.id]===l.answer?'<span class="read-mark" aria-label="Check correct">✓</span>':'')+'</a>'
      ).join('')+'</div></details>';
    });
    $('outline').innerHTML = parts.join('') || '<p class="search-empty">No matching sections or lessons.</p>';
    progress();
  }
  function menu(open) {
    document.body.classList.toggle('sidebar-open', open);
    $('backdrop').hidden = !open;
    $('menu-toggle').setAttribute('aria-expanded', String(open));
    if (open) $('search').focus();
  }
  $('menu-toggle').onclick = () => menu(true);
  $('menu-close').onclick = $('backdrop').onclick = () => { menu(false); $('menu-toggle').focus(); };
  $('sidebar').addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  $('search').addEventListener('input', outline);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
      menu(false); $('menu-toggle').focus();
    }
  });
  matchMedia('(min-width: 821px)').addEventListener('change', e => { if (e.matches) menu(false); });
  $('skip').onclick = e => { e.preventDefault(); $('main-content').focus(); };
  function choices(name, question, options, selected, disabled=false) {
    return '<fieldset><legend>'+html(question)+'</legend>'+options.map((opt,i) =>
      '<label class="answer-choice"><input type="radio" name="'+name+'" value="'+i+'" '+(selected===i?'checked ':'')+(disabled?'disabled':'')+'><span>'+html(opt)+'</span></label>'
    ).join('')+'</fieldset>';
  }
  function lookupSkills(l) {
    // Introduce a combined recall task only after all its component lessons.
    return skills.map((s,i)=>({s,i})).filter(({s}) =>
      Math.max(...s.lessons.map(id=>byId.get(id)))===byId.get(l.id));
  }
  function assemblyLinks(l) {
    if (!l.assembly) return '';
    return '<details class="resources"><summary>Revisit this in Assembly Lab</summary><div class="resource-row">'+l.assembly.map(a =>
      '<a href="'+project('assembly-lab/index.html#lesson='+a.id)+'">'+html(a.title)+' ↗</a>').join('')+'</div></details>';
  }
  function recall(s,i) {
    return '<div class="recall"><p>'+html(s.prompt)+'</p><label for="note-'+i+'">Your explanation</label><textarea id="note-'+i+'" data-note="'+i+'" maxlength="5000" placeholder="Work it out from memory…">'+html(state.notes[i]||'')+'</textarea><details><summary>Compare your explanation</summary><p>'+html(s.model)+'</p></details></div>';
  }
  function breadcrumbs(chapter, includeSection) {
    return '<nav class="guide-crumbs" aria-label="Breadcrumb">'+lessonLink('course','Course overview')+
      (includeSection?'<span aria-hidden="true">/</span>'+lessonLink('section/'+(chapter+1),chapters[chapter]):'')+'</nav>';
  }

  const papers = 'fall-2026/csci2122-exam-lab.html';
  const groupsByChapter = ['C','C','INT','BIT','LIST','MOD','ASM','LAY','CACHE','OS'];
  const groupByLesson = {
    'byte-meaning':'SYS', build:'SYS', lifetime:'MEM', allocate:'MEM', ownership:'MEM',
    'debug-tools':'DEBUG', 'file-descriptor':'DEBUG', flags:'FLOW', 'loop-recall':'FLOW',
    call:'PROC', frames:'PROC', inline:'INLINE', counter:'INLINE'
  };
  function toolLink(path, label, origin='', cls='') {
    const url=new URL(project(path), location.href);
    if(origin) url.searchParams.set('from',origin);
    return '<a class="'+cls+'" href="'+html(url.href)+'">'+html(label)+'</a>';
  }
  function originalLink(q,origin) {
    const written=q.kind==='written';
    return toolLink(papers+'#bright?'+(written?'written':'question')+'='+q.number,
      (written?'Written ':'MCQ ')+q.number+' · '+q.title,origin);
  }
  function rows(items) { return '<ul class="review-rows">'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>'; }
  function navTabs(tab) {
    return '<nav class="study-tabs" aria-label="Practice collections">'+[['papers','Professor’s review'],['drills','Question banks & drills'],['exams','Practice tests'],['sources','Lecture references']].map(([id,label])=>
      '<a href="#practice/'+id+'" '+(tab===id?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
  }
  function practicePage(selection) {
    const tab=['drills','exams','sources'].includes(selection)?selection:'papers';
    const from='practice/'+tab;
    const tool=(path,label)=>toolLink(path,label,from);
    const bank=(mode,label)=>tool(papers+'#'+mode,label);
    const linked=(id,label)=>tool(reviewIndex.tools[id],label);
    let content;
    if(tab==='papers') {
      content='<h2>Work through the professor’s papers</h2><p>Answer in paper order, or choose a concept below for a worked example first. The written solutions include a self-marking rubric.</p>'+
        '<div class="review-pair">'+toolLink(papers+'#bright?question=1','Part 1 · 41 multiple-choice questions',from,'review-choice')+toolLink(papers+'#bright?written=1','Part 2 · 5 written problems',from,'review-choice')+'</div>'+
        '<details class="resources"><summary>Extra cache and assembly practice</summary><p>Part 2 says separate cache-code analysis and C ↔ assembly exercises will follow. For now, try the course’s '+lessonLink('review/performance','cache traversal trace')+' and '+lessonLink('review/control','assembly-to-C loop')+'.</p></details>'+
        '<h2>Review by concept</h2><ol class="topic-index">'+reviewIndex.topics.map(t=>'<li>'+lessonLink('review/'+t.id,t.title)+'</li>').join('')+'</ol>'+
        '<details class="resources"><summary>Answers and assumptions</summary><p>33 MCQs have independent scored interpretations. Eight have missing information or a missing choice. Check the reasoning beside each original.</p>'+bank('audit','See the question-by-question corrections')+'</details>';
    } else if(tab==='drills') {
      content='<h2>Choose the kind of practice you need</h2>'+rows([
        bank('bank','Combined multiple-choice bank')+'<span>Filter by topic or lecture. Review missed questions after answering.</span>',
        bank('written','Written problem bank')+'<span>Write a solution, then compare it with the rubric.</span>',
        bank('progress','Progress and mistakes')+'<span>Revisit earlier answers and export or import your exam progress.</span>'])+
        '<h2>Focused drills</h2>'+rows([
          linked('basics','Quick number conversions')+'<span>Short generated repetitions in binary, hex, two’s complement and masks.</span>',
          linked('drill','Full-pass number trainer')+'<span>Work systematically through every value in a selected pattern.</span>',
          linked('syntax','C syntax and exam practice')+'<span>Practise C syntax, trace programs and work through the five written problems in short multiple-choice steps.</span>',
          linked('a1','A1 · C foundations')+'<span>Follow the assignment’s progression from bit operations to small programs.</span>',
          linked('a2','A2 · C recall')+'<span>Reconstruct syntax and write functions from memory under this drill’s stated C17 assumptions.</span>',
          linked('assembly-lab','C → Assembly Lab')+'<span>Trace registers, predict instructions and practise C ↔ assembly translation.</span>'])+
        '<details class="resources"><summary>Earlier general practice</summary><p>'+linked('general','Open the original eight-question C quiz')+'</p></details>';
    } else if(tab==='exams') {
      content='<h2>Choose a test</h2>'+rows([
        lessonLink('exam','Mixed practice exam')+'<span>20 workbook questions · about 30 minutes · review the deciding condition for each answer.</span>',
        bank('rapid','Timed question round')+'<span>10 questions in 10 minutes or 15 in 15. Feedback follows submission.</span>',
        bank('mock','Three full mock finals')+'<span>Each has 50 multiple-choice questions and five written problems reserved for that mock.</span>',
        linked('midterm','Midterm originals and variants')+'<span>Practise the earlier C17 sample-paper formats, including memory traces and C implementations.</span>'])+
        '<p>'+bank('progress','Review your Exam Lab results')+'</p>';
    } else {
      content='<h2>Find a question by lecture</h2><p>The rows open the corresponding part of the combined bank. The printable lecture view uses the same lecture questions.</p>'+
        rows(reviewIndex.lectures.map(u=>tool(papers+'#bank?unit='+u.number,u.title)))+
        '<h2>Other course material</h2>'+rows([lessonLink('byte-meaning','Lecture 1 · Bits, context and representation'),lessonLink('review/strings','Lecture 2 · Number and word reversal'),lessonLink('review/locality','Lab 9 · Data-dependent traversal'),lessonLink('fork-exec','Lecture 22 · Processes, fork and exec')])+
        '<h2>Source documents and keys</h2>'+rows([tool('fall-2026/csci2122-final.html#questions','Printable lecture question lists and answer keys'),bank('sources','Sources and coverage'),bank('review','Reworded final and midterm review cards'),bank('audit','Corrections and course assumptions'),bank('historical','Historical floating-point supplement')]);
    }
    app.innerHTML=heading('CSCI 2122','Practice','Use the professor’s original questions to check what the course expects. Use the drills and practice tests to try it on fresh examples.')+navTabs(tab)+content;
  }
  function reviewTopic(id) {
    const pos=reviewIndex.topics.findIndex(t=>t.id===id);
    if(pos<0) {practicePage('papers');return;}
    const t=reviewIndex.topics[pos], origin='review/'+id;
    const originals=reviewIndex.questions.filter(q=>q.topic===id);
    const check=lessonLink('checklist/'+id,'Check the '+t.skills.length+' related '+(t.skills.length===1?'skill':'skills'));
    app.innerHTML='<nav class="guide-crumbs">'+lessonLink('practice/papers','Professor’s review')+'</nav>'+
      heading('Review '+(pos+1)+' of '+reviewIndex.topics.length,t.title,t.teach)+
      '<section class="worked-example"><h2>Worked example</h2><p>'+html(t.example)+'</p></section>'+
      '<section class="task"><h2>Change one detail</h2><p>'+html(t.predict)+'</p><details><summary>Check your prediction</summary><p>'+html(t.answer)+'</p></details></section>'+
      (originals.length?'<h2>Try the original question'+(originals.length===1?'':'s')+'</h2>'+rows(originals.map(q=>originalLink(q,origin))):'')+
      (t.extra||[]).map(ex=>'<details class="resources"><summary>'+html(ex.title)+'</summary><p class="preserve-lines">'+html(ex.prompt)+'</p><details><summary>Compare your answer</summary><p>'+html(ex.answer)+'</p></details></details>').join('')+
      '<p class="source-note">'+html(t.source)+'</p><details class="resources"><summary>Revisit the lessons</summary>'+rows(t.lessons.map(id=>lessonLink(id,lessons[byId.get(id)].title)))+'</details><p>'+check+'</p>'+
      '<nav class="footer-nav">'+(pos?lessonLink('review/'+reviewIndex.topics[pos-1].id,'← Previous concept'):lessonLink('practice/papers','All concepts'))+
      (pos+1<reviewIndex.topics.length?lessonLink('review/'+reviewIndex.topics[pos+1].id,'Next · '+reviewIndex.topics[pos+1].title+' →'):lessonLink('practice/exams','Choose a practice test →'))+'</nav>';
  }
  function lessonPractice(l) {
    const from=l.id+'/practice',group=groupByLesson[l.id]||groupsByChapter[l.chapter];
    const originals=reviewIndex.questions.filter(q=>q.lesson===l.id);
    const testItems=exam.flatMap((q,i)=>q.lesson===l.id?[lessonLink('exam/'+(i+1),'Mixed exam Q'+(i+1)+' · '+q.title)]:[]);
    return '<section class="connected-practice"><h2>Practise this concept</h2>'+rows([
      ...originals.map(q=>originalLink(q,from)),...testItems,
      toolLink(papers+'#bank?group='+group,'More questions on this topic',from)])+'</section>';
  }

  function renderCourse() {
    const sectionLinks=sections.map((section,n)=>
      '<li><a href="#section/'+(n+1)+'"><span class="map-number">'+String(n+1).padStart(2,'0')+'</span><span><strong>'+html(chapters[n])+'</strong><span class="map-question">'+html(section.question)+'</span></span></a></li>'
    ).join('');
    const groups = [...new Set(Object.values(outcomes).map(([group])=>group))];
    const alignment=groups.map(group=>{
      const rows=Object.entries(outcomes).filter(([,outcome])=>outcome[0]===group).map(([id,[,text]])=>{
        const links=sections.flatMap((section,n)=>section.targets.some(target=>target[2]===id)?[lessonLink('section/'+(n+1),chapters[n])]:[]);
        return '<li>'+html(text)+'<div class="outcome-links">'+links.join(' · ')+'</div></li>';
      }).join('');
      return '<h3>'+html(group)+'</h3><ul>'+rows+'</ul>';
    }).join('');
    const start=state.last?lessonLink(state.last,'Resume · '+lessons[byId.get(state.last)].title,'cta'):lessonLink('section/1','Start the first section →','cta');
    app.innerHTML=heading('CSCI 2122','Systems programming','Follow a C program from values and pointers to machine instructions, caches and processes. Each lesson has a worked example and a question you can try on your own.')+
      '<div class="guide-actions">'+start+lessonLink('practice/papers','Review with the professor’s questions')+'</div>'+
      '<div class="course-summary"><a href="#checklist"><strong>'+skills.filter((_,i)=>state.mastered[i]).length+' / '+skills.length+'</strong> skills checked</a><a href="#practice/exams">Choose a practice test →</a></div>'+
      '<section class="section-map"><h2>Course sections</h2><ol>'+sectionLinks+'</ol></section>'+
      '<details class="alignment"><summary>Course description and learning outcomes</summary><p>The course introduces tools and techniques for low-level programming in C and x86-64 assembly, memory hierarchies, performance measurement and exceptional control flow.</p><h3>Across the course</h3><ul><li>Manipulate data and code at the machine level.</li><li>Implement and debug moderately complex programs in a low-level language such as C.</li><li>Explain how system structures, including the memory hierarchy and process control, affect program execution.</li></ul>'+alignment+'<p class="source-note">Prerequisites: CSCI 1110 and CSCI 1120. Exclusion: CSCI 2121.</p></details>'+
      '<section class="course-reading"><h2>Course texts</h2><ul><li>R. Bryant and D. O’Hallaron, <a href="https://csapp.cs.cmu.edu/3e/">Computer Systems: A Programmer’s Perspective</a>, 3rd edition, Pearson (2016).</li><li>S. J. Matthews, T. Newhall and K. C. Webb, <a href="https://diveintosystems.org/book/">Dive Into Systems</a>, version 1.2.</li></ul></section>';
  }

  function practical(activity,open) {
    if (!activity) return '';
    const code=activity.code?'<pre><code>'+html(activity.code)+'</code></pre>':'';
    return '<details class="section-activity"'+(open?' open':'')+'><summary>'+html(activity.title)+'</summary><p>'+html(activity.description)+'</p>'+code+
      '<pre><code>'+html(activity.commands)+'</code></pre><ol>'+activity.steps.map(step=>'<li>'+html(step)+'</li>').join('')+'</ol></details>';
  }

  function renderSection(n, activity) {
    const section=sections[n], units=lessons.filter(l=>l.chapter===n);
    const goals=section.targets.map(([task,id])=>'<li>'+html(task)+' '+lessonLink(id,'Lesson · '+lessons[byId.get(id)].title)+(section.tryIt?.lesson===id?lessonLink('section/'+(n+1)+'/activity',section.tryIt.title):'')+'</li>').join('');
    const standards=[...new Set(section.targets.map(target=>target[2]))].map(id=>
      '<li><strong>'+html(outcomes[id][0])+'</strong> · '+html(outcomes[id][1])+'</li>').join('');
    const list=units.map(l=>'<li>'+lessonLink(l.id,l.title)+(state.attempts[l.id]===l.answer?'<span class="completed">Check correct</span>':'')+'</li>').join('');
    const previous=n===0?lessonLink('course','Course overview'):lessonLink('section/'+n,'Previous section · '+chapters[n-1]);
    const relevant=reviewIndex.questions.filter(q=>lessons[byId.get(q.lesson)].chapter===n);
    const chapterTopics=reviewIndex.topics.filter(t=>t.lessons.some(id=>lessons[byId.get(id)].chapter===n));
    const practice='<details class="resources"><summary>Review and practice for this section</summary>'+
      rows([...relevant.map(q=>originalLink(q,'section/'+(n+1))),...chapterTopics.map(t=>lessonLink('review/'+t.id,t.title))])+'</details>';
    const next=n+1<sections.length?lessonLink('section/'+(n+2),'Next section · '+chapters[n+1]):lessonLink('checklist','Master checklist');
    app.innerHTML=breadcrumbs(n,false)+heading('Section '+(n+1)+' of '+sections.length+' · '+units.length+' lessons',chapters[n],section.overview)+
      '<p class="section-question">'+html(section.question)+'</p><div class="guide-actions">'+lessonLink(units[0].id,'Start the first lesson','cta')+'</div>'+
      '<section class="section-targets"><h2>What you’ll be able to do</h2><ul>'+goals+'</ul></section>'+
      '<details class="alignment"><summary>How this section maps to the syllabus</summary><ul>'+standards+'</ul></details>'+
      '<section class="lesson-sequence"><h2>Lessons in this section</h2><ol>'+list+'</ol></section>'+
      practical(section.tryIt,activity)+practice+'<nav class="footer-nav" aria-label="Section order">'+previous+next+'</nav>';
  }

  function spatialExample(picture) {
    if (!picture) return '';
    const lanes=picture.lanes.map(lane=>{
      const cells=lane.cells.map(cell=>'<li><span class="diagram-cell '+(cell.tone||'')+'"><strong>'+html(cell.text)+'</strong>'+
        (cell.detail?'<small>'+html(cell.detail)+'</small>':'')+'</span>'+(cell.link?'<span class="connector">'+html(cell.link)+'</span>':'')+'</li>').join('');
      return '<div class="diagram-lane"><span class="lane-label">'+html(lane.label)+'</span><ul>'+cells+'</ul></div>';
    }).join('');
    return '<figure class="spatial-example"><figcaption>'+html(picture.title)+'</figcaption>'+lanes+'<p>'+html(picture.caption)+'</p></figure>';
  }

  function visualExample(visual,picture) {
    const {type,title,columns,rows,caption}=visual;
    let graphic;
    if (type==='flow') {
      graphic='<ol class="flow-stages">'+rows.map(row=>'<li><strong>'+html(row[0])+'</strong><dl>'+row.slice(1).map((text,i)=>
        '<div><dt>'+html(columns[i+1])+'</dt><dd>'+html(text)+'</dd></div>').join('')+'</dl></li>').join('')+'</ol>';
    } else {
      const headings=columns.map(text=>'<th scope="col">'+html(text)+'</th>').join('');
      const body=rows.map(row=>'<tr><th scope="row">'+html(row[0])+'</th>'+row.slice(1).map(text=>'<td>'+html(text)+'</td>').join('')+'</tr>').join('');
      graphic='<div class="figure-grid"><table aria-label="'+html(title)+'"><thead><tr>'+headings+'</tr></thead><tbody>'+body+'</tbody></table></div>';
    }
    const controls=type==='trace'?'<div class="trace-controls"><button type="button" data-trace-toggle aria-pressed="false">Step through trace</button><button type="button" data-trace-move="-1" hidden>Previous step</button><button type="button" data-trace-move="1" hidden>Next step</button><span class="trace-status" role="status"></span></div>':'';
    const figure='<figure class="lesson-figure figure-'+type+'"><figcaption>'+html(title)+'</figcaption>'+controls+graphic+'<p>'+html(caption)+'</p></figure>';
    return spatialExample(picture)+figure;
  }

  function renderLesson(l, tab) {
    const n=byId.get(l.id);
    const lecture = systemsCourse.lectureResources?.[l.chapter];
    const source = lecture && l.sourcePage
      ? '<a href="'+project('fall-2026/'+lecture.pdf)+'#page='+l.sourcePage+'">'+html(l.source)+' ↗</a>'
      : html(l.source);
    const tabs='<nav class="heading-nav" aria-label="Lesson activity"><a href="#'+l.id+'" '+(tab==='lesson'?'aria-current="page"':'')+'>Lesson</a><a href="#'+l.id+'/practice" '+(tab==='practice'?'aria-current="page"':'')+'>Practice</a><span class="study-note">Step '+(n+1)+' of '+lessons.length+'</span></nav>';
    let content;
    if (tab==='lesson') {
      content='<div class="lesson-overview">'+l.overview.split(/\n\n/).map(p=>'<p>'+html(p)+'</p>').join('')+'</div>'
        +visualExample(l.visual,l.picture)
        +'<section class="worked-example"><h2>Worked example</h2><pre><code>'+html(l.example)+'</code></pre><ol>'+l.steps.map(s=>'<li>'+html(s)+'</li>').join('')+'</ol></section>'
        +experiment(l)+assemblyLinks(l)
        +(l.listing?'<details class="resources"><summary>'+html(l.listing.title)+'</summary><pre><code>'+html(l.listing.code)+'</code></pre></details>':'')
        +'<p class="source-note">'+source+'</p><a class="cta" href="#'+l.id+'/practice">Try it yourself →</a>';
    } else {
      const previous=state.attempts[l.id];
      content='<details class="chapter-overview" open><summary>Starting example</summary><pre><code>'+html(l.example)+'</code></pre></details><form id="concept-form">'+choices('concept',l.question,l.options,previous)+'<button class="primary" type="submit">Check answer</button><p class="response" id="feedback" role="status"></p></form>'
        +lookupSkills(l).map(({s,i})=>'<section class="task"><h2>Explain it from memory</h2>'+recall(s,i)+'<a href="#checklist/'+i+'">Open this checklist item →</a></section>').join('')
        +assemblyLinks(l)+lessonPractice(l);
    }
    const sectionId='section/'+(l.chapter+1);
    const activity=sections[l.chapter].tryIt;
    if (activity?.lesson===l.id) content+='<p class="activity-link">'+lessonLink(sectionId+'/activity',activity.title)+'</p>';
    const prevLesson=lessons[n-1], nextLesson=lessons[n+1];
    const prev=prevLesson?.chapter===l.chapter ? lessonLink(prevLesson.id,'← Previous lesson') : lessonLink(sectionId,'Section overview');
    let next=lessonLink('checklist','Review the checklist →');
    if (nextLesson) next=nextLesson.chapter===l.chapter ? lessonLink(nextLesson.id,'Next lesson →') : lessonLink('section/'+(nextLesson.chapter+1),'Next section · '+chapters[nextLesson.chapter]);
    app.innerHTML=breadcrumbs(l.chapter,true)+heading(chapters[l.chapter],l.title,tab==='lesson'?l.intro:'Use the starting example below. Change the condition named in the question and predict the result.')+tabs+content+'<nav class="footer-nav" aria-label="Lesson order"><span>'+prev+'</span>'+next+'</nav>';
    if (tab==='lesson') wireExperiment(l);
    else {
      function feedback(choice) {
        const right=choice===l.answer;
        $('feedback').textContent=(right?'Correct. ':'Look again. ')+l.reason;
      }
      if (Number.isInteger(state.attempts[l.id])) feedback(state.attempts[l.id]);
      $('concept-form').onsubmit=e=>{
        e.preventDefault();
        const choice=new FormData(e.target).get('concept');
        if (choice===null) { $('feedback').textContent='Choose an answer first.'; return; }
        state.attempts[l.id]=Number(choice);
        save(); feedback(Number(choice));outline();
      };
    }
  }
  function checklist(tab) {
    const topic=reviewIndex.topics.find(t=>t.id===tab);
    const visible=skills.map((skill,i)=>({skill,i})).filter(({i})=>!topic||topic.skills.includes(i));
    const groups=[...new Set(visible.map(({skill})=>skill.group))];
    const lists=groups.map(group=>{
      const members=visible.filter(({skill})=>skill.group===group);
      const open=topic||members.some(({i})=>String(i)===tab);
      return '<details class="master-group" '+(open?'open':'')+'><summary>'+html(group)+'<span data-master-group="'+html(group)+'"></span></summary>'+
        members.map(({skill:s,i})=>'<section class="skill" id="skill-'+i+'"><label><input type="checkbox" data-skill="'+i+'" '+(state.mastered[i]?'checked':'')+'><span>'+html(s.title)+'</span></label><details '+(String(i)===tab?'open':'')+'><summary>Test this skill</summary>'+recall(s,i)+'<p class="check-links">Revisit · '+s.lessons.map(id=>lessonLink(id,lessons[byId.get(id)].title)).join(' · ')+'</p></details></section>').join('')+'</details>';
    }).join('');
    app.innerHTML=heading('CSCI 2122',topic?topic.title+' · checklist':'Master checklist','Open a topic. Explain a changed example from memory, compare your reasoning, then check the skill.')+
      (topic?'<p>'+lessonLink('review/'+topic.id,'← Back to this review')+' · '+lessonLink('checklist','Show all skills')+'</p>':'')+
      '<p id="skill-count" role="status"></p>'+lists+'<p>'+lessonLink('exam','Take the mixed practice exam →','cta')+'</p>';
    updateMastery();
  }
  function updateMastery() {
    $('skill-count').textContent=skills.filter((s,i)=>state.mastered[i]).length+' of '+skills.length+' skills checked';
    for(const count of app.querySelectorAll('[data-master-group]')){
      const boxes=Array.from(count.closest('details').querySelectorAll('[data-skill]'));
      count.textContent=boxes.filter(b=>b.checked).length+' / '+boxes.length;
    }
  }
  function examPage() {
    const graded=state.submitted;
    let correct=0;
    const rows=exam.map((q,i)=>{
      const selected=state.examAnswers[i];
      const right=selected===q.answer;
      if (right) correct++;
      const feedback=graded?'<div class="response"><strong>'+(right?'Correct.':'Review this one.')+'</strong> '+html(q.options[q.answer])+'. '+html(q.reason)+'<p>Change one detail. '+html(q.variation)+'</p>'+lessonLink(q.lesson,'Review '+lessons[byId.get(q.lesson)].title+' →')+'</div>':'';
      return '<section class="exam-item" id="mixed-q-'+(i+1)+'"><h2>Question '+(i+1)+'</h2>'+choices('exam-'+i,q.question,q.options,selected,graded)+feedback+'</section>';
    }).join('');
    app.innerHTML=heading('Exam preparation','Mixed practice exam','The workbook’s 20 questions. Give yourself 30 minutes and write down the deciding condition for each choice. Grade when you have answered every question.')+
      (graded?'<p class="response" role="status"><strong>'+correct+' / '+exam.length+' correct</strong></p>':'<p id="answered" aria-live="polite"></p>')+
      '<form id="exam-form">'+rows+'<div class="button-row">'+(graded?'<button type="button" data-retry>Start a fresh attempt</button>':'<button class="primary" type="submit">Grade my exam</button>')+'<span id="exam-feedback" role="status"></span></div></form>'+
      '<details class="resources"><summary>More portfolio practice</summary><div class="resource-row">'+[
        ['quiz.html?course=2122','CSCI 2122 practice test'],['csci2122-final.html?unit=20#practice','Interrupts lecture practice'],['midterm.html','Midterm builder'],['a2-recall.html','C recall'],['drill.html','Bits and pointers']
      ].map(([path,label])=>'<a href="'+project('fall-2026/'+path)+'">'+label+' ↗</a>').join('')+'</div></details>';
    if (!graded) updateAnswered();
    $('exam-form').onsubmit=e=>{
      e.preventDefault();
      const missing=exam.findIndex((q,i)=>state.examAnswers[i]===undefined);
      if (missing>=0) {
        $('exam-feedback').textContent='Answer question '+(missing+1)+' to finish.';
        const el=app.querySelector('[name="exam-'+missing+'"]');
        el.focus(); el.scrollIntoView({block:'center'}); return;
      }
      state.submitted=true;save();render(true);
    };
  }
  function updateAnswered() {
    $('answered').textContent=exam.filter((q,i)=>Number.isInteger(state.examAnswers[i])).length+' of '+exam.length+' answered';
  }
  app.addEventListener('input',e=>{
    if (e.target.matches('textarea[data-note]')) { state.notes[e.target.dataset.note]=e.target.value; save(); }
  });
  app.addEventListener('change',e=>{
    if(e.target.matches('[data-skill]')) { state.mastered[e.target.dataset.skill]=e.target.checked;save(e.target.dataset.skill);updateMastery(); }
    if(e.target.name?.startsWith('exam-') && !state.submitted) {
      state.examAnswers[Number(e.target.name.slice(5))]=Number(e.target.value);save();updateAnswered();
    }
  });
  app.addEventListener('click',e=>{
    const traceButton=e.target.closest('[data-trace-toggle], [data-trace-move]');
    if (traceButton) {
      const figure=traceButton.closest('figure');
      const rows=[...figure.querySelectorAll('tbody tr')];
      const toggle=figure.querySelector('[data-trace-toggle]');
      const enabled=toggle.getAttribute('aria-pressed')==='true';
      const active=traceButton===toggle?!enabled:enabled;
      const step=traceButton===toggle?0:Number(figure.dataset.step)+Number(traceButton.dataset.traceMove);
      figure.dataset.step=step;
      toggle.setAttribute('aria-pressed',String(active));
      toggle.textContent=active?'Show full trace':'Step through trace';
      for (const button of figure.querySelectorAll('[data-trace-move]')) {
        button.hidden=!active;
        button.disabled=button.dataset.traceMove==='-1'?step===0:step===rows.length-1;
      }
      rows.forEach((row,i)=>{row.hidden=active && i>step;row.classList.toggle('current-step',active && i===step);});
      figure.querySelector('.trace-status').textContent=active?'Step '+(step+1)+' of '+rows.length+' · '+rows[step].cells[0].textContent:'';
    }
    if(e.target.closest('[data-retry]')){state.examAnswers={};state.submitted=false;save();render(true);}
  });
  function experiment({id, trace}) {
    if (trace) return '<details class="experiment"><summary>Trace both stacks step by step</summary><div class="lab-controls"><button type="button" id="previous-state">Back one step</button><button type="button" id="next-state">Next step</button></div><div id="switch-state" aria-live="polite"></div></details>';
    if(id==='bit-order') return '<details class="experiment"><summary>Try a bit position</summary><div class="lab-controls"><label>Position <input type="number" min="0" max="31" value="12" id="bit-pos"></label><label>Numbering <select id="bit-order"><option>LSB-first</option><option>MSB-first</option></select></label></div><p id="bit-output" aria-live="polite"></p></details>';
    if(id==='direct'||id==='ways') return '<details class="experiment"><summary>Step through the cache</summary><p>Read byte addresses 0, 1, 7, 8, 0 from a cold eight-byte cache.</p><div class="lab-controls"><label>Geometry <select id="cache-ways"><option value="1">4 sets, one way</option><option value="2">2 sets, two ways</option></select></label><button id="back-access">Back</button><button id="next-access">Read next byte</button></div><div id="trace" aria-live="polite"></div></details>';
    return '';
  }
  function wireExperiment({id, trace}) {
    if (trace) {
      let step = 0;
      const show = () => {
        const frame = trace[step];
        const rows = [['Active stack', frame.active], ['Process P', frame.process], ['Kernel', frame.kernel]];
        $('switch-state').innerHTML = '<p><strong>Step '+(step+1)+' of '+trace.length+'.</strong> '+html(frame.event)+'</p><table aria-label="Stack state"><tbody>'+
          rows.map(([label, value])=>'<tr><th scope="row">'+html(label)+'</th><td>'+html(value)+'</td></tr>').join('')+'</tbody></table>';
        $('previous-state').disabled = step === 0;
        $('next-state').disabled = step === trace.length-1;
      };
      $('previous-state').onclick = () => { step--; show(); };
      $('next-state').onclick = () => { step++; show(); };
      show();
      return;
    }
    if (id==='bit-order') {
      const update=()=>{
        const p=$('bit-pos').valueAsNumber;
        if(!Number.isInteger(p)||p<0||p>31){$('bit-output').textContent='Enter a whole position from 0 to 31.';return;}
        const slot=p%8, shift=$('bit-order').selectedIndex ? 7-slot : slot;
        $('bit-output').textContent='Byte '+Math.floor(p/8)+', slot '+slot+', shift '+shift+'. Mask 0x'+(1<<shift).toString(16).padStart(2,'0').toUpperCase()+' ('+(1<<shift).toString(2).padStart(8,'0')+').';
      };
      $('bit-pos').oninput=$('bit-order').onchange=update;update();
    }
    if(id!=='direct'&&id!=='ways')return;
    let count=0;
    $('cache-ways').value=id==='direct'?'1':'2';
    const addresses=[0,1,7,8,0];
    const show=()=>{
      const ways=Number($('cache-ways').value), sets=4/ways;
      const lines=Array.from({length:sets},()=>[]);
      const history=[];
      let last='All lines are invalid.';
      for(const addr of addresses.slice(0,count)){
        const block=Math.floor(addr/2),set=block%sets,tag=Math.floor(block/sets);
        const slot=lines[set],hit=slot.includes(tag);
        if(hit) slot.splice(slot.indexOf(tag),1);
        if(slot.length===ways)slot.shift();
        slot.push(tag);
        history.push(hit?'H':'M');
        last='Byte '+addr+' → block '+block+', set '+set+', tag '+tag+'. '+(hit?'Hit.':'Miss.');
      }
      $('trace').innerHTML='<p><strong>'+last+'</strong> '+history.join(' · ')+'</p><table><thead><tr><th>Set</th><th>Resident tags (oldest first)</th></tr></thead><tbody>'+lines.map((tags,s)=>'<tr><th scope="row">'+s+'</th><td>'+[...tags,...Array(ways-tags.length).fill('invalid')].join(', ')+'</td></tr>').join('')+'</tbody></table>';
      $('next-access').disabled=count===addresses.length;$('back-access').disabled=count===0;
    };
    $('next-access').onclick=()=>{count++;show();};$('back-access').onclick=()=>{count--;show();};
    $('cache-ways').onchange=show;show();
  }
  function render(focus=false) {
    const {id,tab,section,activity}=route();
    if (id==='course') renderCourse();
    else if (id==='section') renderSection(section,activity);
    else if (id==='practice') practicePage(tab);
    else if (id==='review') reviewTopic(tab);
    else if (id==='exam') examPage();
    else if (id==='checklist') checklist(tab);
    else { state.last=id;save();renderLesson(lessons[byId.get(id)],tab); }
    document.title=app.querySelector('h1').textContent+' · Systems Lab';
    const area=id==='checklist'?'checklist':['exam','practice','review'].includes(id)?'practice':'learn';
    for(const a of document.querySelectorAll('[data-area]')){
      if(a.dataset.area===area) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    outline();menu(false);
    if(focus){window.scrollTo(0,0);app.querySelector('h1').focus({preventScroll:true});}
    if(id==='section' && activity) {
      const summary=app.querySelector('.section-activity summary');
      summary?.focus({preventScroll:true});summary?.scrollIntoView({block:'start'});
    }
    if(id==='exam' && /^\d+$/.test(tab||'')) $('mixed-q-'+tab)?.scrollIntoView({block:'start'});
    if(id==='checklist' && /^\d+$/.test(tab||'')) {
      document.getElementById('skill-'+tab)?.scrollIntoView({block:'center'});
    }
  }
  window.addEventListener('storage', event=>{
    if(event.key!==key) return;
    try { state.mastered=record(JSON.parse(event.newValue || '{}').mastered); } catch { return; }
    if(route().id==='checklist') {
      for (const box of app.querySelectorAll('[data-skill]')) box.checked=!!state.mastered[box.dataset.skill];
      updateMastery();
    }
  });
  window.addEventListener('hashchange',()=>render(true));render();
})();
