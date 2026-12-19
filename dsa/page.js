// =========================================================================
// Application state and persistence
// =========================================================================
const STORAGE_KEYS = {
  MASTERED: 'patterndsa_mastered_v2',
  RECALL: 'patterndsa_recall_v2',
  LANG: 'patterndsa_lang_v2',
};

const state = {
  selectedPatternId: PATTERNS[0].id,
  activeTab: 'problems',         // 'overview' | 'problems'
  difficultyFilter: 'All',       // 'All' | 'Medium' | 'Hard'
  statusFilter: 'All',           // 'All' | 'To Review' | 'Done'
  searchQuery: '',
  mastered: new Set(),
  activeRecall: false,
  preferredLang: 'cpp',          // 'cpp' | 'python' | 'java'
  selectedProblemId: null,
  revealedIds: new Set(),
};

function loadPersistedState() {
  try {
    const savedMastered = JSON.parse(localStorage.getItem(STORAGE_KEYS.MASTERED) || '[]');
    if (Array.isArray(savedMastered)) state.mastered = new Set(savedMastered);
    state.activeRecall = localStorage.getItem(STORAGE_KEYS.RECALL) === 'true';
    const savedLang = localStorage.getItem(STORAGE_KEYS.LANG);
    if (savedLang === 'cpp' || savedLang === 'python' || savedLang === 'java') state.preferredLang = savedLang;
  } catch (e) {
    console.warn('localStorage read failed:', e);
  }
}

function savePersistedState() {
  try {
    localStorage.setItem(STORAGE_KEYS.MASTERED, JSON.stringify([...state.mastered]));
    localStorage.setItem(STORAGE_KEYS.RECALL, String(state.activeRecall));
    localStorage.setItem(STORAGE_KEYS.LANG, state.preferredLang);
  } catch (e) {
    console.warn('localStorage write failed:', e);
  }
}

// =========================================================================
// Toast feedback
// =========================================================================
let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  toast.classList.remove('translate-y-16', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('translate-y-16', 'opacity-0');
    toast.classList.remove('translate-y-0', 'opacity-100');
  }, 1800);
}

// =========================================================================
// Guide views
// =========================================================================
function getTotalProblems() {
  return PATTERNS.reduce((sum, p) => sum + p.problems.length, 0);
}

function getPatternMastered(p) {
  return p.problems.filter(pr => state.mastered.has(pr.id)).length;
}

function renderProgress() {
  const total = getTotalProblems();
  const done = state.mastered.size;
  renderGuideProgress(done, total, 'done');
}

function renderSidebar() {
  const query = state.searchQuery.trim().toLowerCase();
  const patterns = PATTERNS.filter(p => !query ||
    p.name.toLowerCase().includes(query) || p.coreIdea.toLowerCase().includes(query));
  const items = patterns.map(p => ({
    title: p.shortName,
    done: getPatternMastered(p),
    total: p.problems.length,
    current: !query && p.id === state.selectedPatternId,
    select: () => selectEntry(p.id),
  }));
  if (query) {
    for (const pattern of PATTERNS) {
      for (const problem of pattern.problems) {
        const text = [problem.title, problem.coreIdea, problem.difficulty, ...problem.tags].join(' ');
        if (text.toLowerCase().includes(query)) {
          items.push({ title: problem.title, detail: pattern.shortName, select: () => selectEntry(pattern.id, problem.id) });
        }
      }
    }
  }
  renderGuideList(items);
}

function selectEntry(patternId, problemId) {
  state.selectedPatternId = patternId;
  state.selectedProblemId = problemId || null;
  state.searchQuery = '';
  state.activeTab = problemId ? 'problems' : 'overview';
  if (problemId) {
    state.difficultyFilter = 'All';
    state.statusFilter = 'All';
  }
  resetGuideSearch();
  closeGuideDrawer();
  renderAll();
  if (problemId) focusDsaProblem();
  window.scrollTo(0, 0);
}

function renderHeader() {
  const pattern = PATTERNS.find(p => p.id === state.selectedPatternId);
  document.getElementById('patternTitle').textContent = pattern.name;
  document.getElementById('patternMasteryPill').textContent = getPatternMastered(pattern) + '/' + pattern.problems.length + ' done';
  document.getElementById('activeRecallToggle').checked = state.activeRecall;

  const languageClass = 'px-3 py-1.5 text-xs font-mono rounded-lg transition ';
  for (const [id, language] of [['globalLangCpp', 'cpp'], ['globalLangPy', 'python'], ['globalLangJava', 'java']]) {
    const button = document.getElementById(id);
    const active = state.preferredLang === language;
    button.className = languageClass + (active ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200');
    button.setAttribute('aria-pressed', String(active));
  }
  document.getElementById('pattern-tabs').innerHTML = guideTabs(state.activeTab, 'Problems', pattern.problems.length, 'setPageTab');
}

function setPageTab(tab) {
  state.activeTab = tab;
  state.selectedProblemId = null;
  renderAll();
  window.scrollTo(0, 0);
}

function renderOverview(pattern) {
  const templateLang = state.preferredLang === 'java' ? 'java' : 'cpp';
  const templateLanguage = state.preferredLang === 'java' ? 'Java' : 'C++ STL';
  return `
        <div class="space-y-6">
          <section class="p-6 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80">
            <div class="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
              Core Mental Model
            </div>
            <p class="text-slate-800 dark:text-slate-200 text-sm sm:text-base leading-relaxed">${pattern.coreIdea}</p>
          </section>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section class="p-6 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80">
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
                Recognition Signals
              </h3>
              <ul class="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                ${pattern.signals.map(s => `
              <li class="flex items-start gap-2.5">
                <span class="text-emerald-700 dark:text-emerald-400 mt-1 text-xs">▸</span>
                <span class="leading-relaxed">${s}</span>
              </li>
            `).join('')}
              </ul>
            </section>

            <section class="p-6 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80 space-y-3">
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-amber-400"></span>
                Complexity & Common Pitfalls
              </h3>
              <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 text-sm">
                <div class="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-500">Time Profile</div>
                <div class="text-slate-800 dark:text-slate-200 mt-0.5">${pattern.complexity.time}</div>
              </div>
              <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 text-sm">
                <div class="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-500">Space Profile</div>
                <div class="text-slate-800 dark:text-slate-200 mt-0.5">${pattern.complexity.space}</div>
              </div>
              <div class="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 text-sm">
                <div class="text-[10px] font-mono uppercase text-rose-700 dark:text-rose-400">Common Pitfalls</div>
                <div class="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">${pattern.complexity.pitfalls}</div>
              </div>
            </section>
          </div>

          <section data-code-example class="rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80 overflow-hidden">
            <div class="px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">${templateLanguage}</span>
                <span class="text-sm font-medium text-slate-800 dark:text-slate-200">Reusable Pattern Template</span>
              </div>
              <button type="button" data-copy-code disabled class="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition">
                Copy Template
              </button>
            </div>
            ${guideCodeBlock(pattern.id, templateLang, "templates")}
          </section>

          ${guidePracticeButton(pattern.problems.length, 'Problems', 'setPageTab')}
        </div>
      `;
}

function renderProblems(pattern) {
  const filtered = pattern.problems.filter(pr => {
    if (state.difficultyFilter !== 'All' && pr.difficulty !== state.difficultyFilter) return false;
    const isMastered = state.mastered.has(pr.id);
    if (state.statusFilter === 'Done' && !isMastered) return false;
    if (state.statusFilter === 'To Review' && isMastered) return false;
    return true;
  });

  const diffPills = ['All', 'Medium', 'Hard'];
  const statusPills = ['All', 'To Review', 'Done'];

  return `
        <div class="space-y-5">
          <h2 class="text-lg font-bold">Practice Problems (${pattern.problems.length})</h2>
          <!-- Problem filters -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80">
            <div class="flex items-center gap-4 flex-wrap">
              <div class="flex items-center gap-1.5">
                <span class="text-[11px] font-mono text-slate-500 dark:text-slate-500 mr-1">Diff:</span>
                ${diffPills.map(d => `
              <button data-diff="${d}" class="diff-pill px-2.5 py-1 text-xs font-medium rounded-lg border transition ${
                state.difficultyFilter === d
                  ? 'bg-slate-100 dark:bg-slate-100 text-slate-950 dark:text-slate-950 border-slate-100 dark:border-slate-100'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
              }">${d}</button>
            `).join('')}
              </div>
              <div class="flex items-center gap-1.5">
                <span class="text-[11px] font-mono text-slate-500 dark:text-slate-500 mr-1">Status:</span>
                ${statusPills.map(s => `
              <button data-status="${s}" class="status-pill px-2.5 py-1 text-xs font-medium rounded-lg border transition ${
                state.statusFilter === s
                  ? 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
              }">${s}</button>
            `).join('')}
              </div>
            </div>
          </div>

          <!-- Problem list -->
          <div class="space-y-4">
            ${filtered.length === 0 ? `
          <div class="p-10 rounded-2xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/80 text-center text-sm text-slate-500 dark:text-slate-500">
            No problems match the current filters in this pattern.
          </div>
        ` : filtered.map(pr => guideProblemCard({
              ...pr, status: state.mastered.has(pr.id) ? 'Done' : '',
            }, 'openDsaProblem')).join('')}
          </div>
        </div>
      `;
}

function renderProblemDetail(pattern, pr) {
  return `<div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          ${guideBackToPractice('closeDsaProblem')}
          ${guideProblemSwitcher(pattern.problems, pr.id, 'openDsaProblem')}
        </div>
        ${renderProblemSolution(pr)}
      </div>`;
}

function renderProblemSolution(pr) {
  const isMastered = state.mastered.has(pr.id);
  const isHidden = state.activeRecall && !state.revealedIds.has(pr.id);
  const diffCls = pr.difficulty === 'Hard'
    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20'
    : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';

  return `
        <article id="card-${pr.id}" class="rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80 overflow-hidden transition">
          <!-- Problem header -->
          <div class="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap">
                <h3 tabindex="-1" class="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">${pr.title}</h3>
                <span class="text-[11px] font-mono px-2 py-0.5 rounded-full border ${diffCls}">${pr.difficulty}</span>
                <span class="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-50 dark:bg-slate-950 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-800">${pr.time}</span>
                <span class="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-50 dark:bg-slate-950 text-cyan-700 dark:text-cyan-400 border border-slate-200 dark:border-slate-800">${pr.space}</span>
              </div>
              <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">${pr.summary}</p>
            </div>

            ${guideDoneButton(pr.id, isMastered, 'toggleDsaDone')}
          </div>

          <!-- Solution -->
            <div class="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-200 dark:border-slate-800/70 space-y-4">
              ${isHidden ? `
            <div class="p-6 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-dashed border-slate-300 dark:border-slate-700 text-center">
              <p class="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">Active Recall Mode is ON</p>
              <p class="text-xs text-slate-500 dark:text-slate-500 mt-1 mb-4">Formulate the Core Idea, code solution, and follow-up before revealing.</p>
              <button data-reveal-id="${pr.id}" class="reveal-btn px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition">
                Reveal Answer
              </button>
            </div>
          ` : `
            <!-- Core Idea -->
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 mb-1">Core Idea / Intuition</div>
              <p class="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">${pr.coreIdea}</p>
            </div>

            <!-- Solution Code -->
            <div data-code-example class="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/90 overflow-hidden">
              <div class="px-4 py-2.5 bg-white dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span class="text-xs font-mono text-slate-700 dark:text-slate-300">${state.preferredLang === 'cpp' ? 'C++ (STL)' : state.preferredLang === 'python' ? 'Python 3' : 'Java'} Solution</span>
                <button type="button" data-copy-code disabled class="px-2.5 py-1 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition disabled:opacity-50 disabled:cursor-not-allowed">
                  Copy Code
                </button>
              </div>
              ${guideCodeBlock(pr.id, state.preferredLang)}
            </div>

            <!-- Follow-up -->
            <div class="p-4 rounded-xl bg-indigo-500/5 border border-indigo-500/20">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-1">Follow-up</div>
              <p class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">${pr.followUp}</p>
            </div>
          `}
            </div>
        </article>
      `;
}

function renderWorkspace() {
  const container = document.getElementById('workspaceContent');
  const pattern = PATTERNS.find(p => p.id === state.selectedPatternId);

  if (state.activeTab === 'overview') {
    container.innerHTML = renderOverview(pattern);
  } else {
    const problem = pattern.problems.find(pr => pr.id === state.selectedProblemId);
    container.innerHTML = problem ? renderProblemDetail(pattern, problem) : renderProblems(pattern);

    container.querySelectorAll('.diff-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.difficultyFilter = btn.dataset.diff;
        renderWorkspace();
      });
    });
    container.querySelectorAll('.status-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.statusFilter = btn.dataset.status;
        renderWorkspace();
      });
    });
    container.querySelectorAll('.reveal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.revealedIds.add(btn.dataset.revealId);
        renderWorkspace();
      });
    });
  }
  mountGuideCode(container, showToast);
}

function toggleDsaDone(id) {
  if (state.mastered.has(id)) state.mastered.delete(id);
  else state.mastered.add(id);
  showToast(state.mastered.has(id) ? 'Marked as done' : 'Marked as not done');
  savePersistedState();
  renderAll();
}

function focusDsaProblem() {
  document.querySelector('#workspaceContent article h3')?.focus({ preventScroll: true });
}

function openDsaProblem(problemId) {
  state.selectedProblemId = problemId;
  renderWorkspace();
  focusDsaProblem();
  window.scrollTo(0, 0);
}

function closeDsaProblem() {
  const problemId = state.selectedProblemId;
  state.selectedProblemId = null;
  renderWorkspace();
  window.scrollTo(0, 0);
  restoreGuidePracticeFocus(`[data-problem-id="${problemId}"]`);
}

function renderAll() {
  renderProgress();
  renderSidebar();
  renderHeader();
  renderWorkspace();
}

// =========================================================================
// Global controls
// =========================================================================
function initApp() {
  loadPersistedState();

  document.getElementById('guide-search').addEventListener('input', event => {
    state.searchQuery = event.target.value;
    renderSidebar();
  });

  document.getElementById('globalLangCpp').addEventListener('click', () => {
    state.preferredLang = 'cpp';
    savePersistedState();
    renderHeader();
    renderWorkspace();
  });
  document.getElementById('globalLangPy').addEventListener('click', () => {
    state.preferredLang = 'python';
    savePersistedState();
    renderHeader();
    renderWorkspace();
  });
  document.getElementById('globalLangJava').addEventListener('click', () => {
    state.preferredLang = 'java';
    savePersistedState();
    renderHeader();
    renderWorkspace();
  });

  document.getElementById('activeRecallToggle').addEventListener('change', (e) => {
    state.activeRecall = e.target.checked;
    state.revealedIds.clear();
    savePersistedState();
    renderWorkspace();
    showToast(state.activeRecall ? 'Active Recall Mode ON' : 'Active Recall Mode OFF');
  });

  bindProgressReset('resetProgressBtn', 'This clears all DSA mastery progress saved in this browser.', () => {
    state.mastered.clear();
    savePersistedState();
    renderAll();
    showToast('Mastery progress reset');
  });

  renderAll();
}

window.addEventListener('DOMContentLoaded', initApp);
