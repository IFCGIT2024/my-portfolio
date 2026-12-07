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
    if (id === 'course' || id === 'checklist' || id === 'exam') return { id, tab };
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
    const resume=state.last?lessonLink(state.last,'Resume · '+lessons[byId.get(state.last)].title,'resume-link'):'';
    app.innerHTML=heading('CSCI 2122 · Guided course','Systems programming','Follow a C program from its source code to the instructions, memory and operating-system services that make it run.')+
      '<div class="guide-actions">'+lessonLink('section/1','Start with Reading C','cta')+resume+'<a href="'+project('fall-2026/csci2122-exam-lab.html#guide')+'">Review for the final →</a></div>'+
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
    const next=n+1<sections.length?lessonLink('section/'+(n+2),'Next section · '+chapters[n+1]):lessonLink('checklist','Master checklist');
    app.innerHTML=breadcrumbs(n,false)+heading('Section '+(n+1)+' of '+sections.length+' · '+units.length+' lessons',chapters[n],section.overview)+
      '<p class="section-question">'+html(section.question)+'</p><div class="guide-actions">'+lessonLink(units[0].id,'Start the first lesson','cta')+'</div>'+
      '<section class="section-targets"><h2>What you’ll be able to do</h2><ul>'+goals+'</ul></section>'+
      '<details class="alignment"><summary>How this section maps to the syllabus</summary><ul>'+standards+'</ul></details>'+
      '<section class="lesson-sequence"><h2>Lessons in this section</h2><ol>'+list+'</ol></section>'+
      practical(section.tryIt,activity)+'<nav class="footer-nav" aria-label="Section order">'+previous+next+'</nav>';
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
        +assemblyLinks(l)+(lecture?'<p class="resource-row"><a href="'+project('fall-2026/csci2122-final.html?unit='+lecture.unit+'#practice')+'">Practise this lecture in the final review ↗</a></p>':'');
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
    let group='';
    const rows=skills.map((s,i)=>{
      const title=s.group===group?'':'<h2>'+html(s.group)+'</h2>';
      group=s.group;
      return title+'<section class="skill" id="skill-'+i+'"><label><input type="checkbox" data-skill="'+i+'" '+(state.mastered[i]?'checked':'')+'><span>'+html(s.title)+'</span></label><details '+(String(i)===tab?'open':'')+'><summary>Test this skill</summary>'+recall(s,i)+'<p class="check-links">Review · '+s.lessons.map(id=>lessonLink(id,lessons[byId.get(id)].title)).join(' ')+'</p></details></section>';
    }).join('');
    app.innerHTML=heading('Exam preparation','Master checklist','Try each task from memory. Compare your reasoning with the model. Check a skill when you can explain a changed example, then revisit it a day later before the mixed exam.')+'<p id="skill-count" role="status"></p>'+rows+'<p>'+lessonLink('exam','Take the mixed exam →','cta')+'</p>';
    updateMastery();
  }
  function updateMastery() {
    $('skill-count').textContent=skills.filter((s,i)=>state.mastered[i]).length+' of '+skills.length+' skills checked';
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
    else if (id==='exam') examPage();
    else if (id==='checklist') checklist(tab);
    else { state.last=id;save();renderLesson(lessons[byId.get(id)],tab); }
    document.title=app.querySelector('h1').textContent+' · Systems Lab';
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
