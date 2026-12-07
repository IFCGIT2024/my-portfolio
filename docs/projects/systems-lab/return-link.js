// An internally linked drill can take the student back to the exact course activity.
(() => {
  const template=document.getElementById('systems-course-navigation');
  if (template) {
    if (new URLSearchParams(location.search).get('course')!=='2122') return;
    const bar=document.querySelector('.topbar');
    bar.hidden=true;
    bar.before(template.content.cloneNode(true));
    document.documentElement.classList.add('systems-quiz');
  }
  const link=document.querySelector('[data-course-return]');
  if (!link) return;
  const from=new URLSearchParams(location.search).get('from') || '';
  if (!/^[a-z][a-z0-9-]*(\/[a-z0-9-]+){0,2}$/.test(from)) return;
  link.href='../systems-lab/index.html#'+from;
  link.textContent=from.startsWith('review/')?'← Review concept':from.startsWith('section/')?'← Course section':from.startsWith('practice')?'← Practice collection':'← Lesson practice';
  link.hidden=false;
})();
