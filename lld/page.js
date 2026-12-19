// =========================================================================
// Application state and persistence
// =========================================================================
const STORAGE_KEYS = {
  REVISED: 'lld_hub_revised_v1',
  NOTES: 'lld_hub_notes_v1',
  LANGUAGE: 'lld_hub_language_v1'
};

function loadJsonSet(key) {
  try {
    const raw = localStorage.getItem(key);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (e) {
    return new Set();
  }
}

function loadJsonMap(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

const savedLanguage = (() => {
  try {
    const value = localStorage.getItem(STORAGE_KEYS.LANGUAGE);
    return ['java', 'cpp', 'python', 'typescript'].includes(value) ? value : 'java';
  } catch (e) { return 'java'; }
})();

const state = {
  selectedPatternId: LLD_DATA[0].id,
  selectedProblemId: null,
  activeTab: 'overview',
  searchQuery: '',
  revisedSet: loadJsonSet(STORAGE_KEYS.REVISED),
  notesMap: loadJsonMap(STORAGE_KEYS.NOTES),
  preferredLanguage: savedLanguage
};

const TOTAL_PROBLEMS = LLD_DATA.reduce((sum, p) => sum + p.problems.length, 0);

// =========================================================================
// UI helpers
// =========================================================================
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toast-message');
  msgEl.textContent = message;
  toast.classList.remove('translate-y-16', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add('translate-y-16', 'opacity-0');
  }, 2200);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =========================================================================
// Practice interactions
// =========================================================================
function selectPattern(patternId) {
  state.selectedPatternId = patternId;
  state.selectedProblemId = null;
  state.activeTab = 'overview';
  state.searchQuery = '';
  resetGuideSearch();
  closeGuideDrawer();
  renderAll();
  window.scrollTo(0, 0);
}

function selectProblem(patternId, problemId) {
  state.selectedPatternId = patternId;
  state.selectedProblemId = problemId;
  state.activeTab = 'problems';
  state.searchQuery = '';
  resetGuideSearch();
  closeGuideDrawer();
  renderAll();
  window.scrollTo(0, 0);
}

function openRandomProblem() {
  const all = [];
  for (const pat of LLD_DATA) {
    for (const prob of pat.problems) {
      all.push({ patId: pat.id, probId: prob.id });
    }
  }
  const unrevised = all.filter(item => !state.revisedSet.has(item.probId));
  const pool = unrevised.length > 0 ? unrevised : all;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  selectProblem(pick.patId, pick.probId);
  showToast(unrevised.length > 0 ? 'Loaded an unrevised random problem' : 'Loaded a random problem');
}

function toggleRevised(problemId, event) {
  if (event) event.stopPropagation();
  if (state.revisedSet.has(problemId)) {
    state.revisedSet.delete(problemId);
    showToast('Marked as not done');
  } else {
    state.revisedSet.add(problemId);
    showToast('Marked as done');
  }
  try {
    localStorage.setItem(STORAGE_KEYS.REVISED, JSON.stringify(Array.from(state.revisedSet)));
  } catch (e) { }
  renderAll();
}

let noteTimer = null;
function saveNote(problemId, value) {
  state.notesMap[problemId] = value;
  try {
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(state.notesMap));
  } catch (e) { }
  const status = document.getElementById('note-save-status');
  if (status) {
    status.classList.remove('opacity-0');
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(() => status.classList.add('opacity-0'), 1400);
  }
}

function setLldLanguage(language) {
  state.preferredLanguage = language;
  try { localStorage.setItem(STORAGE_KEYS.LANGUAGE, language); } catch (e) { }
  renderMainContent();
  document.querySelector('[data-lld-language][aria-pressed="true"]')?.focus({ preventScroll: true });
}

function toggleAccordion(idx) {
  const body = document.getElementById('acc-body-' + idx);
  const icon = document.getElementById('acc-icon-' + idx);
  if (!body || !icon) return;
  body.classList.toggle('hidden');
  icon.classList.toggle('rotate-180');
}

function renderProgress() {
  renderGuideProgress(state.revisedSet.size, TOTAL_PROBLEMS, 'done');
}

function renderSidebar() {
  const query = state.searchQuery.trim().toLowerCase();
  const items = LLD_DATA.filter(pattern => !query ||
    [pattern.title, pattern.subtitle, pattern.coreIdea].some(text => text.toLowerCase().includes(query))
  ).map(pattern => ({
    title: pattern.title,
    detail: pattern.subtitle,
    done: pattern.problems.filter(problem => state.revisedSet.has(problem.id)).length,
    total: pattern.problems.length,
    current: !query && pattern.id === state.selectedPatternId,
    select: () => selectPattern(pattern.id),
  }));
  if (query) {
    for (const pattern of LLD_DATA) {
      for (const problem of pattern.problems) {
        const text = [problem.title, problem.statement, problem.coreIdea, ...problem.tags].join(' ');
        if (text.toLowerCase().includes(query)) {
          items.push({ title: problem.title, detail: pattern.title, select: () => selectProblem(pattern.id, problem.id) });
        }
      }
    }
  }
  renderGuideList(items);
}

function renderMainContent() {
  const main = document.getElementById('main-content');
  const pat = LLD_DATA.find(p => p.id === state.selectedPatternId) || LLD_DATA[0];
  const problem = pat.problems.find(pr => pr.id === state.selectedProblemId);
  const done = pat.problems.filter(pr => state.revisedSet.has(pr.id)).length;
  const heading = `
    <div class="guide-heading">
      <div class="mb-2 flex flex-wrap items-center gap-2">
        <span class="px-2 py-0.5 rounded-md text-xs font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">${pat.category}</span>
        <span class="text-xs font-mono text-slate-500 dark:text-slate-400">${done}/${pat.problems.length} done</span>
      </div>
      <h1>${pat.title}</h1>
      <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">${pat.subtitle}</p>
    </div>`;
  const tabs = guideTabs(state.activeTab, 'Problems', pat.problems.length, 'setPageTab');
  const content = problem ? renderProblemDetail(pat, problem) :
    state.activeTab === 'problems' ? renderProblemList(pat) : renderPatternOverview(pat);
  main.innerHTML = heading + tabs + content;
  mountGuideCode(main, showToast);
}

function setPageTab(tab) {
  state.activeTab = tab;
  state.selectedProblemId = null;
  renderMainContent();
  window.scrollTo(0, 0);
}

function renderProblemList(pat) {
  return `<div class="max-w-5xl mx-auto space-y-4 animate-fade-in pb-12">
    <h2 class="text-lg font-bold">Practice Problems (${pat.problems.length})</h2>
    <div class="grid gap-4">${pat.problems.map(prob => guideProblemCard({
    ...prob, difficulty: prob.level, summary: prob.statement,
    status: state.revisedSet.has(prob.id) ? 'Done' : '',
  }, 'openLldProblem')).join('')}</div>
  </div>`;
}

function openLldProblem(problemId) {
  selectProblem(state.selectedPatternId, problemId);
}

function closeLldProblem() {
  const problemId = state.selectedProblemId;
  setPageTab('problems');
  restoreGuidePracticeFocus(`[data-problem-id="${problemId}"]`);
}

function renderPatternOverview(pat) {
  return `
    <div class="max-w-5xl mx-auto space-y-6 animate-fade-in pb-12">
      <!-- Core Idea Card -->
      <section class="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-indigo-500/5 to-transparent border border-indigo-500/25 dark:border-indigo-500/20">
        <div class="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm mb-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2zM9 21h6"/></svg>
          Core Idea
        </div>
        <p class="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">${pat.coreIdea}</p>
      </section>

      <!-- Visual Architecture Diagram -->
      <section class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Architecture &amp; Flow</h3>
        ${renderDesign(pat.id)}
        <h4 class="mt-4 mb-1 text-sm font-bold">Worked example</h4>
        <p class="text-sm leading-relaxed">${escapeHtml(LLD_EXAMPLES[pat.id])}</p>
      </section>

      <!-- When to Use & Anti-Patterns -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 class="text-sm font-bold text-emerald-600 dark:text-emerald-400 mb-3 flex items-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>
            When to Use
          </h3>
          <ul class="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            ${pat.whenToUse.map(item => `<li class="flex items-start gap-2"><span class="text-emerald-500 mt-1">•</span><span>${item}</span></li>`).join('')}
          </ul>
        </section>
        <section class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 class="text-sm font-bold text-rose-600 dark:text-rose-400 mb-3 flex items-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>
            Common Anti-Patterns
          </h3>
          <ul class="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            ${pat.antiPatterns.map(item => `<li class="flex items-start gap-2"><span class="text-rose-500 mt-1">•</span><span>${item}</span></li>`).join('')}
          </ul>
        </section>
      </div>

      <!-- Key Interview Signals -->
      <section class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 class="text-sm font-bold text-indigo-600 dark:text-indigo-400 mb-3 flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          Key Interview Signals
        </h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${pat.interviewSignals.map(sig => `
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300">
                  ${sig}
                </div>
              `).join('')}
        </div>
      </section>

      ${guidePracticeButton(pat.problems.length, 'Problems', 'setPageTab')}
    </div>
  `;
}

function renderProblemDetail(pat, prob) {
  const isRev = state.revisedSet.has(prob.id);
  const savedNote = state.notesMap[prob.id] || '';
  const activeLanguage = prob.languages.includes(state.preferredLanguage)
    ? state.preferredLanguage
    : prob.languages[0];
  const languageLabels = { java: 'Java', cpp: 'C++', python: 'Python', typescript: 'TypeScript' };
  const languageOptions = ['java', 'cpp', 'python', ...(prob.languages.includes('typescript') ? ['typescript'] : [])];

  return `
    <div class="max-w-5xl mx-auto space-y-6 animate-fade-in pb-12">
      <!-- Top Navigation & Sibling Switcher -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        ${guideBackToPractice('closeLldProblem')}
        ${guideProblemSwitcher(pat.problems, prob.id, 'openLldProblem')}
      </div>

      <!-- Problem Header -->
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div class="flex flex-wrap items-center gap-2 mb-2">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20">${prob.level}</span>
            ${prob.tags.map(t => `<span class="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${t}</span>`).join('')}
          </div>
          <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">${prob.title}</h2>
        </div>
        ${guideDoneButton(prob.id, isRev, 'toggleRevised')}
      </div>

      <!-- Problem Statement & Requirements -->
      <section class="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">Problem Statement</h3>
          <p class="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">${prob.statement}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <h4 class="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-2">Functional Requirements</h4>
            <ul class="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              ${prob.functionalReqs.map(r => `<li class="flex items-start gap-2"><span class="text-indigo-500 mt-0.5">▸</span><span>${r}</span></li>`).join('')}
            </ul>
          </div>
          <div>
            <h4 class="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-2">Non-Functional &amp; Concurrency</h4>
            <ul class="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              ${prob.nonFunctionalReqs.map(r => `<li class="flex items-start gap-2"><span class="text-amber-500 mt-0.5">▸</span><span>${r}</span></li>`).join('')}
            </ul>
          </div>
        </div>
      </section>

      <!-- Core Idea Behind the Solution -->
      <section class="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-indigo-500/15 via-indigo-500/10 to-transparent border border-indigo-500/30">
        <div class="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-bold text-sm mb-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          Core Idea Behind the Solution
        </div>
        <p class="text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-100">${prob.coreIdea}</p>
      </section>

      ${renderSolutionFlow(prob.id)}

      <!-- Key Components / Interfaces -->
      <section>
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-3">Key Components &amp; Interfaces</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${prob.components.map(c => `
                <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div class="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 mb-1">${c.name}</div>
                  <p class="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">${c.role}</p>
                </div>
              `).join('')}
        </div>
      </section>

      <!-- Solution Code Block -->
      <section data-code-example class="rounded-2xl overflow-hidden border border-slate-800 bg-[#0b1120] shadow-lg">
        <div class="lld-code-toolbar px-3 sm:px-4 py-2 bg-slate-900/90 border-b border-slate-800">
          <span class="text-xs font-mono font-semibold text-slate-300">Reference implementation</span>
          <div class="lld-code-languages flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-700" role="group" aria-label="Implementation language">
            ${languageOptions.map(lang => `
              <button type="button" data-lld-language="${lang}" onclick="setLldLanguage(this.dataset.lldLanguage)"
                ${prob.languages.includes(lang) ? '' : 'disabled title="Implementation not available for this problem"'}
                aria-pressed="${activeLanguage === lang}"
                class="px-2 min-h-8 rounded-md text-[11px] font-mono transition disabled:opacity-50 disabled:cursor-not-allowed ${activeLanguage === lang ? 'bg-indigo-600 text-white' : 'text-slate-400 enabled:hover:text-white'}">${languageLabels[lang]}</button>
            `).join('')}
          </div>
          <button type="button" data-copy-code disabled class="min-h-8 px-3 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 flex items-center gap-1.5 transition-colors">
            <svg aria-hidden="true" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copy Code
          </button>
        </div>
        ${guideCodeBlock(prob.id, activeLanguage)}
      </section>

      <!-- Key Trade-offs & Follow-ups -->
      <section>
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-3">Key Trade-offs &amp; Follow-up Questions</h3>
        <div class="space-y-2.5">
          ${prob.tradeoffs.map((t, idx) => `
                <div class="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <button onclick="toggleAccordion(${idx})" class="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                    <span class="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">${t.q}</span>
                    <svg id="acc-icon-${idx}" class="w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${idx === 0 ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
                  </button>
                  <div id="acc-body-${idx}" class="${idx === 0 ? '' : 'hidden'} px-4 pb-4 pt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80">
                    ${t.a}
                  </div>
                </div>
              `).join('')}
        </div>
      </section>

      <!-- Personal Notes -->
      <section class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div class="flex items-center justify-between mb-2">
          <label for="problem-notes" class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <svg class="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Personal Revision Notes
          </label>
          <span id="note-save-status" class="text-[11px] font-mono text-emerald-500 opacity-0 transition-opacity">Saved</span>
        </div>
        <textarea id="problem-notes" rows="3" oninput="saveNote('${prob.id}', this.value)" placeholder="Jot down edge cases, alternative locking ideas, or interview takeaways..." class="w-full p-3 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all">${escapeHtml(savedNote)}</textarea>
      </section>
    </div>
  `;
}

function renderAll() {
  renderProgress();
  renderSidebar();
  renderMainContent();
}

// Initialize App
document.getElementById('guide-search').addEventListener('input', event => {
  state.searchQuery = event.target.value;
  renderSidebar();
});
renderAll();
