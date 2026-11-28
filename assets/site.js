const tracks = {
  dsa: 'Data structures & algorithms',
  lld: 'Low-level design',
  hld: 'High-level system design',
  ldr: 'Leadership & behavioral',
};

const icons = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  moon: '<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1 9 9 0 1 0 20.9 13.4Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
};

function siteIcon(name, className = '') {
  return `<svg class="${className}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

function mountSite() {
  const track = document.body.dataset.track;
  const root = track ? '../' : './';
  const header = document.querySelector('.site-header');
  header.innerHTML = `
    <div class="site-header-inner">
      <div class="site-brand-group">
        ${track ? `<button class="site-icon-button guide-menu" type="button" aria-label="Browse patterns" aria-controls="sidebar" aria-expanded="false">${siteIcon('menu')}</button>` : ''}
        <a href="${root}" class="site-brand" aria-label="Pattern home">
          <span class="site-mark" aria-hidden="true">P</span><span>pattern<span class="site-brand-dot">.</span></span>
        </a>
      </div>
      <nav class="site-nav" aria-label="Main navigation">
        <a href="${root}"${track ? '' : ' aria-current="page"'}>Home</a>
        ${Object.entries(tracks).map(([id, name]) => `<a href="${root}${id}/" title="${name}"${track === id ? ' aria-current="page"' : ''}>${id.toUpperCase()}</a>`).join('')}
      </nav>
      <button class="site-icon-button site-theme" type="button">${siteIcon('sun', 'theme-sun')}${siteIcon('moon', 'theme-moon')}</button>
    </div>`;

  const themeButton = header.querySelector('.site-theme');
  function labelThemeButton() {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    themeButton.setAttribute('aria-label', `Switch to ${next} theme`);
    themeButton.title = themeButton.getAttribute('aria-label');
  }
  labelThemeButton();
  themeButton.addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    labelThemeButton();
    try {
      localStorage.setItem(themeKey, dark ? 'dark' : 'light');
    } catch {
      // The theme can still change for the current page.
    }
  });

  if (!track) return;

  const sidebar = document.getElementById('sidebar');
  const actions = sidebar.innerHTML;
  sidebar.innerHTML = `
    <div class="guide-sidebar-top">
      <div class="guide-sidebar-title">
        <p id="guide-title">${escapeSiteText(tracks[track])}</p>
        <button class="site-icon-button guide-close" type="button" aria-label="Close patterns">${siteIcon('close')}</button>
      </div>
      <div class="guide-search">
        ${siteIcon('search')}
        <input id="guide-search" type="text" aria-label="Search this guide" placeholder="Search this guide…" autocomplete="off" />
        <button class="site-icon-button" id="guide-clear" type="button" aria-label="Clear search" hidden>${siteIcon('close')}</button>
      </div>
      <div class="guide-progress">
        <span>Progress</span><span id="guide-progress-text"></span>
        <progress id="guide-progress" aria-label="Guide progress" value="0" max="1"></progress>
      </div>
      ${actions}
    </div>
    <nav class="guide-patterns" id="guide-patterns" aria-label="Patterns and search results"></nav>`;

  const backdrop = document.querySelector('.guide-backdrop');
  const main = document.querySelector('main');
  const menu = header.querySelector('.guide-menu');
  const close = sidebar.querySelector('.guide-close');
  const search = document.getElementById('guide-search');
  const clear = document.getElementById('guide-clear');
  const desktop = window.matchMedia('(min-width: 64rem)');

  function setDrawer(open) {
    sidebar.classList.toggle('is-open', open);
    sidebar.inert = !desktop.matches && !open;
    backdrop.hidden = !open;
    header.inert = open;
    main.inert = open;
    menu.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('drawer-open', open);
  }

  menu.addEventListener('click', () => {
    setDrawer(true);
    close.focus();
  });
  function dismissDrawer() {
    setDrawer(false);
    menu.focus();
  }
  close.addEventListener('click', dismissDrawer);
  backdrop.addEventListener('click', dismissDrawer);
  desktop.addEventListener('change', () => {
    const hadFocus = sidebar.contains(document.activeElement);
    const wasOpen = sidebar.classList.contains('is-open');
    setDrawer(false);
    if (desktop.matches && wasOpen) search.focus();
    if (!desktop.matches && hadFocus) menu.focus();
  });
  sidebar.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('is-open')) return;
    if (event.key === 'Escape') dismissDrawer();
    if (event.key !== 'Tab') return;
    const focusable = [...sidebar.querySelectorAll('button, input')].filter(element => element.getClientRects().length);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  search.addEventListener('input', () => { clear.hidden = !search.value; });
  clear.addEventListener('click', () => {
    resetGuideSearch();
    search.dispatchEvent(new Event('input'));
    search.focus();
  });
  setDrawer(false);

  return () => {
    if (sidebar.classList.contains('is-open')) {
      setDrawer(false);
      main.focus({ preventScroll: true });
    }
  };
}

const closeGuideDrawer = mountSite();

function resetGuideSearch() {
  document.getElementById('guide-search').value = '';
  document.getElementById('guide-clear').hidden = true;
}

function renderGuideProgress(done, total, label) {
  const progress = document.getElementById('guide-progress');
  progress.max = total || 1;
  progress.value = done;
  document.getElementById('guide-progress-text').textContent = `${done} / ${total} ${label}`;
}

function escapeSiteText(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function renderGuideList(items, emptyMessage = 'No matches found.') {
  const list = document.getElementById('guide-patterns');
  const focusedIndex = [...list.children].indexOf(document.activeElement);
  list.innerHTML = items.map(({ title, detail, done, total, current }) => `
    <button type="button" class="guide-item"${current ? ' aria-current="true"' : ''}>
      <span class="guide-item-title">${escapeSiteText(title)}</span>
      ${total ? `<span class="guide-item-count" data-complete="${done === total}">${done}/${total}</span>` : ''}
      ${detail ? `<span class="guide-item-detail">${escapeSiteText(detail)}</span>` : ''}
    </button>`).join('') || `<p class="guide-empty" role="status">${escapeSiteText(emptyMessage)}</p>`;
  items.forEach(({ select }, index) => list.children[index].addEventListener('click', select));
  if (focusedIndex >= 0) {
    const target = list.querySelector('[aria-current]') || list.children[focusedIndex];
    target?.focus({ preventScroll: true });
  }
}

function guideTabs(active, label, total, change, practice = 'problems') {
  return `<div class="guide-tabs" role="group" aria-label="Pattern views">
    <button type="button" class="guide-tab" aria-pressed="${active === 'overview'}" onclick="changeGuideTab('${change}', 'overview')">Pattern overview</button>
    <button type="button" class="guide-tab" aria-pressed="${active === practice}" onclick="changeGuideTab('${change}', '${practice}')">${label} (${total})</button>
  </div>`;
}

function changeGuideTab(handler, view) {
  window[handler](view);
  document.querySelector('.guide-tabs .guide-tab[aria-pressed="true"]').focus({ preventScroll: true });
}

function guidePracticeButton(total, label, handler, view = 'problems') {
  return `<div class="flex justify-end">
    <button type="button" onclick="changeGuideTab('${handler}', '${view}')" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition flex items-center gap-2">
      Practice ${total} ${label}
      <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>
    </button>
  </div>`;
}

function guideBackToPractice(handler) {
  return `<button type="button" onclick="${handler}()" class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
    <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 12H5m6 6l-6-6 6-6"/></svg>
    Back to practice
  </button>`;
}

function restoreGuidePracticeFocus(selector) {
  const item = document.querySelector(selector);
  const tab = document.querySelector('.guide-tabs .guide-tab[aria-pressed="true"]');
  (item || tab)?.focus();
}

function guideProblemSwitcher(problems, currentId, open) {
  return `<nav class="flex flex-wrap items-center gap-1.5" aria-label="Problems in this pattern">
    ${problems.map(({ id, title }, index) => {
      const current = id === currentId;
      return `<button type="button" data-switch-problem="${escapeSiteText(id)}" aria-label="Problem ${index + 1}: ${escapeSiteText(title)}"${current ? ' aria-current="true"' : ''}
        onclick="switchGuideProblem('${open}', this.dataset.switchProblem)" class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${current ? 'bg-indigo-500 text-white font-semibold shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40'}">P${index + 1}</button>`;
    }).join('')}
  </nav>`;
}

function switchGuideProblem(open, id) {
  window[open](id);
  document.querySelector('[data-switch-problem][aria-current="true"]')?.focus({ preventScroll: true });
}

function guideDoneButton(id, done, toggle) {
  return `<button type="button" data-guide-done="${escapeSiteText(id)}" aria-pressed="${done}"
    onclick="toggleGuideDone('${toggle}', this.dataset.guideDone)"
    class="shrink-0 self-start px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-colors ${done
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'}">
    <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>
    ${done ? 'Done' : 'Mark as Done'}
  </button>`;
}

function toggleGuideDone(toggle, id) {
  window[toggle](id);
  document.querySelector('[data-guide-done]')?.focus({ preventScroll: true });
}

function guideProblemCard({ id, title, difficulty, summary, status }, open) {
  return `<button type="button" data-problem-id="${escapeSiteText(id)}" onclick="${open}(this.dataset.problemId)" class="w-full text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 transition">
    <span class="text-xs font-mono text-slate-600 dark:text-slate-400">${escapeSiteText(difficulty)}${status ? ' · ' + escapeSiteText(status) : ''}</span>
    <span class="block text-base font-bold mt-1">${escapeSiteText(title)}</span>
    <span class="guide-card-summary block mt-2">${escapeSiteText(summary)}</span>
  </button>`;
}

function bindProgressReset(buttonId, message, resetProgress) {
  const button = document.getElementById(buttonId);
  const dialog = document.createElement('dialog');
  dialog.className = 'guide-dialog';
  dialog.setAttribute('aria-labelledby', 'reset-progress-title');
  dialog.setAttribute('aria-describedby', 'reset-progress-description');
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="reset-progress-title">Reset progress?</h2>
      <p id="reset-progress-description">${escapeSiteText(message)}</p>
      <div class="guide-dialog-actions">
        <button type="submit" class="guide-action" value="cancel" autofocus>Cancel</button>
        <button type="submit" class="guide-action guide-danger" value="reset">Reset progress</button>
      </div>
    </form>`;
  document.body.append(dialog);
  button.addEventListener('click', () => {
    closeGuideDrawer();
    dialog.returnValue = '';
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'reset') resetProgress();
    const menu = document.querySelector('.guide-menu');
    (menu.getClientRects().length ? menu : button).focus({ preventScroll: true });
  });
}
