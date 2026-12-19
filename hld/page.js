/**
 * ============================================================================
 * APPLICATION STATE & PERSISTENCE
 * ============================================================================
 */
const STORAGE_KEYS = {
  REVISED: 'staffprep_revised_v1',
  SELECTED_PATTERN: 'staffprep_selected_pattern_v1'
};

const state = {
  selectedPatternId: localStorage.getItem(STORAGE_KEYS.SELECTED_PATTERN) || PATTERNS[0].id,
  selectedProblemId: null,
  activeTab: 'overview', // 'overview' | 'problems'
  categoryFilter: 'ALL', // 'ALL' | 'Data & Storage' | 'Resilience & Scale' | 'Distributed Infra'
  searchQuery: '',
  revisedSet: new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.REVISED) || '[]')),
};

// Ensure selectedPatternId is valid
if (!PATTERNS.some(p => p.id === state.selectedPatternId)) {
  state.selectedPatternId = PATTERNS[0].id;
}

/**
 * ============================================================================
 * HELPERS
 * ============================================================================
 */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
  }, 2000);
}

function copyTextToClipboard(text) {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showToast('Copied solution to clipboard');
  } catch (err) {
    showToast('Unable to copy');
  }
}

function saveRevised() {
  localStorage.setItem(STORAGE_KEYS.REVISED, JSON.stringify([...state.revisedSet]));
}

function getPatternProgress(pattern) {
  const total = pattern.problems.length;
  const done = pattern.problems.filter(p => state.revisedSet.has(p.id)).length;
  return { done, total };
}

function getGlobalProgress() {
  let total = 0;
  let done = 0;
  PATTERNS.forEach(pat => {
    total += pat.problems.length;
    done += pat.problems.filter(p => state.revisedSet.has(p.id)).length;
  });
  return { done, total };
}

function getDifficultyBadge(diff) {
  switch (diff) {
    case 'Medium':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    case 'Hard':
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
    case 'Advanced':
      return 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20';
    default:
      return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
  }
}

function getCategoryMeta(category) {
  switch (category) {
    case 'Data & Storage':
      return {
        short: 'Data',
        badge: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
        borderBadge: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20'
      };
    case 'Resilience & Scale':
      return {
        short: 'Scale',
        badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        borderBadge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
      };
    case 'Distributed Infra':
      return {
        short: 'Infra',
        badge: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
        borderBadge: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
      };
    default:
      return {
        short: category,
        badge: 'bg-slate-500/10 text-slate-500',
        borderBadge: 'bg-slate-500/10 text-slate-500 border border-slate-500/20'
      };
  }
}

/**
 * ============================================================================
 * RENDERING FUNCTIONS
 * ============================================================================
 */
function renderGlobalProgress() {
  const { done, total } = getGlobalProgress();
  renderGuideProgress(done, total, 'done');
}

function renderFilterTabs() {
  document.querySelectorAll('.filter-tab').forEach(btn => {
    const isActive = btn.dataset.filter === state.categoryFilter;
    btn.setAttribute('aria-pressed', String(isActive));
    if (isActive) {
      btn.className = 'filter-tab py-1.5 text-[11px] font-semibold rounded-md transition-all bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm';
    } else {
      btn.className = 'filter-tab py-1.5 text-[11px] font-medium rounded-md transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200';
    }
  });
}

function renderSidebar() {
  const q = state.searchQuery.trim().toLowerCase();

  const filtered = PATTERNS.filter(pat => {
    const matchesCat = state.categoryFilter === 'ALL' || pat.category === state.categoryFilter;
    if (!matchesCat) return false;
    if (!q) return true;
    const inTitle = pat.title.toLowerCase().includes(q) || pat.shortDesc.toLowerCase().includes(q);
    const inExamples = (pat.realWorldExamples || []).some(ex =>
      ex.company.toLowerCase().includes(q) || ex.usage.toLowerCase().includes(q)
    );
    const inProblems = pat.problems.some(pr =>
      pr.title.toLowerCase().includes(q) ||
      (pr.companyTags || []).some(t => t.toLowerCase().includes(q))
    );
    return inTitle || inExamples || inProblems;
  });

  renderGuideList(filtered.map(pattern => ({
    title: pattern.title,
    detail: getCategoryMeta(pattern.category).short,
    ...getPatternProgress(pattern),
    current: !q && pattern.id === state.selectedPatternId,
    select: () => selectPattern(pattern.id),
  })));
}

function renderMainContent() {
  const container = document.getElementById('main-content');
  const pattern = PATTERNS.find(p => p.id === state.selectedPatternId) || PATTERNS[0];
  const { done, total } = getPatternProgress(pattern);
  const catMeta = getCategoryMeta(pattern.category);

  // Shared Pattern Header + Two-Tab Navigation
  const headerAndTabsHtml = `
        <section class="fade-in">
          <!-- Pattern Header -->
          <div class="guide-heading flex flex-col justify-between gap-4">
            <div>
              <div class="flex items-center gap-2 mb-2">
                <span class="text-[11px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${catMeta.borderBadge}">
                  ${escapeHtml(pattern.category)}
                </span>
                <span class="text-xs font-mono text-slate-500 dark:text-slate-400">
                  ${done}/${total} done
                </span>
              </div>
              <h1>
                ${escapeHtml(pattern.title)}
              </h1>
              <p class="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                ${escapeHtml(pattern.shortDesc)}
              </p>
            </div>

            <!-- Key Metrics Badges -->
            <div class="flex flex-wrap gap-2">
              ${pattern.metrics.map(m => `
            <div class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <span class="text-slate-500 dark:text-slate-400 mr-1">${escapeHtml(m.label)}:</span>
              <span class="font-mono font-semibold text-slate-800 dark:text-slate-200">${escapeHtml(m.value)}</span>
            </div>
          `).join('')}
            </div>
          </div>

          ${guideTabs(state.activeTab, 'Problems', total, 'setActiveTab')}
        </section>
      `;

  // =========================================================================
  // TAB 1: PATTERN DEEP DIVE & DIAGRAMS
  // =========================================================================
  if (state.activeTab === 'overview') {
    const overviewTabHtml = `
          <div class="space-y-5 pb-12 fade-in">
            <!-- Core Mental Model -->
            <div class="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/70 to-white dark:from-indigo-950/30 dark:to-slate-900 border border-indigo-200/70 dark:border-indigo-500/20 shadow-sm">
              <div class="flex items-center gap-2 mb-2">
                <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
                </svg>
                <h3 class="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Core Mental Model</h3>
              </div>
              <p class="text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                ${escapeHtml(pattern.coreIdea)}
              </p>
            </div>

            <!-- Reference Architecture Diagram -->
            <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 overflow-hidden shadow-sm">
              <div class="px-4 py-2.5 bg-slate-800/80 dark:bg-slate-900/90 border-b border-slate-700/60 dark:border-slate-800 flex items-center justify-between">
                <span class="text-[11px] font-mono font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <span class="w-2 h-2 rounded-full bg-cyan-400"></span>
                  Reference Architecture Blueprint
                </span>
                <span class="text-[11px] font-mono text-slate-400">Request and data flows</span>
              </div>
              <div class="p-4 sm:p-5 overflow-x-auto">
                ${renderHldDiagram(pattern.id, pattern.title + ' architecture diagram')}
              </div>
            </div>

            <!-- Step-by-Step Mechanics -->
            <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80">
              <h3 class="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-3.5 flex items-center gap-2">
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                How It Works (Key Mechanics)
              </h3>
              <ol class="space-y-3">
                ${pattern.mechanics.map((step, i) => `
              <li class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-3">
                <span class="shrink-0 w-5 h-5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-[11px] font-mono font-bold flex items-center justify-center mt-0.5">${i + 1}</span>
                <span>${escapeHtml(step)}</span>
              </li>
            `).join('')}
              </ol>
            </div>

            <!-- Real-World Production Examples -->
            <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80">
              <h3 class="text-xs font-mono font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400 mb-3.5 flex items-center gap-2">
                <span class="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                Real-World Production Systems
              </h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${pattern.realWorldExamples.map(ex => `
              <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                <div class="text-xs font-bold text-slate-900 dark:text-white mb-1">${escapeHtml(ex.company)}</div>
                <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">${escapeHtml(ex.usage)}</p>
              </div>
            `).join('')}
              </div>
            </div>

            <!-- Two-Column Grid: Signal Triggers & Advanced Nuances -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <!-- Signal Triggers -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80">
                <h3 class="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-3 flex items-center gap-2">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  When to Use (Signal Triggers)
                </h3>
                <ul class="space-y-2.5">
                  ${pattern.signals.map(sig => `
                <li class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2.5">
                  <span class="text-emerald-500 mt-1 shrink-0">›</span>
                  <span>${escapeHtml(sig)}</span>
                </li>
              `).join('')}
                </ul>
              </div>

              <!-- Advanced Nuances -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800/80">
                <h3 class="text-xs font-mono font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 flex items-center gap-2">
                  <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  Advanced Nuances &amp; Tradeoffs
                </h3>
                <ul class="space-y-2.5">
                  ${pattern.advancedNuances.map(nuance => `
                <li class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2.5">
                  <span class="text-amber-500 mt-1 shrink-0">★</span>
                  <span>${escapeHtml(nuance)}</span>
                </li>
              `).join('')}
                </ul>
              </div>
            </div>

            <!-- 60-Second Revision Checklist -->
            <div class="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-500/20">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <h3 class="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                  60-Second Interview Revision Sheet
                </h3>
              </div>
              <ul class="space-y-2">
                ${pattern.revisionChecklist.map(item => `
              <li class="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed flex items-start gap-2.5">
                <span class="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5 shrink-0">✓</span>
                <span>${escapeHtml(item)}</span>
              </li>
            `).join('')}
              </ul>
            </div>
            ${guidePracticeButton(total, 'Problems', 'setActiveTab')}
          </div>
        `;

    container.innerHTML = `${headerAndTabsHtml}${overviewTabHtml}`;
    return;
  }

  // =========================================================================
  // TAB 2: INTERVIEW PROBLEMS
  // =========================================================================
  const problemsHeaderHtml = `
        <div class="mb-5">
          <h2 class="text-lg font-bold">Practice Problems (${total})</h2>
        </div>
      `;
  const idx = pattern.problems.findIndex(problem => problem.id === state.selectedProblemId);
  const prob = pattern.problems[idx];
  if (!prob) {
    const cards = pattern.problems.map(problem => guideProblemCard({
      ...problem, summary: problem.statement,
      status: state.revisedSet.has(problem.id) ? 'Done' : '',
    }, 'openHldProblem')).join('');
    container.innerHTML = `${headerAndTabsHtml}${problemsHeaderHtml}<div class="grid gap-4 pb-12">${cards}</div>`;
    return;
  }
  container.innerHTML = `
        ${headerAndTabsHtml}
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          ${guideBackToPractice('closeHldProblem')}
          ${guideProblemSwitcher(pattern.problems, prob.id, 'openHldProblem')}
        </div>
        <div class="pb-12">${renderProblemDetail(pattern, prob, idx)}</div>
      `;
}

function renderProblemDetail(pattern, prob, idx) {
  const isRevised = state.revisedSet.has(prob.id);

  return `
        <article class="rounded-2xl bg-white dark:bg-slate-900/80 border transition-all duration-200 ${
          isRevised
            ? 'border-emerald-500/30 dark:border-emerald-500/30'
            : 'border-slate-200 dark:border-slate-800/80'
        } overflow-hidden shadow-sm">

          <!-- Card Header -->
          <div class="p-5 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800/60">
            <div class="space-y-2">
              <div class="flex items-center gap-2.5 flex-wrap">
                <span class="text-xs font-mono font-semibold text-slate-400 dark:text-slate-500">0${idx + 1}</span>
                <h4 tabindex="-1" class="text-base sm:text-lg font-bold text-slate-900 dark:text-white">${escapeHtml(prob.title)}</h4>
                <span class="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full border ${getDifficultyBadge(prob.difficulty)}">
                  ${escapeHtml(prob.difficulty)}
                </span>
              </div>
              ${prob.companyTags ? `
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-1">Real-World:</span>
              ${prob.companyTags.map(tag => `
                    <span class="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70">
                      ${escapeHtml(tag)}
                    </span>
                  `).join('')}
            </div>
          ` : ''}
            </div>

            ${guideDoneButton(prob.id, isRevised, 'toggleRevised')}
          </div>

          <!-- Problem Statement, Constraints & Back-of-the-Envelope Scale -->
          <div class="p-5 space-y-4">
            <div class="space-y-2.5">
              <p class="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                ${escapeHtml(prob.statement)}
              </p>
              <div class="flex flex-col sm:flex-row sm:items-center gap-2 text-xs font-mono">
                <span class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70">
                  Scale: ${escapeHtml(prob.scaleNumbers)}
                </span>
                <span class="text-slate-500 dark:text-slate-400">
                  Constraints: ${escapeHtml(prob.constraints)}
                </span>
              </div>
            </div>

            <!-- Core Idea Block -->
            <div class="rounded-xl border border-indigo-200/70 dark:border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-950/20 overflow-hidden">
              <div class="p-4 fade-in">
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-[11px] font-mono font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Core Architectural Idea (The "Aha!" Moment)
                  </span>
                </div>
                <p class="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  ${escapeHtml(prob.coreIdea)}
                </p>
              </div>
            </div>

            <!-- Architecture Diagram + Breakdown Block -->
            <div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 overflow-hidden">
              <div class="fade-in">
                <div class="px-4 py-2.5 bg-slate-800/80 dark:bg-slate-900/90 border-b border-slate-700/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    <span class="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-300">
                      System Diagram &amp; Architecture Flow
                    </span>
                    <span class="text-[11px] font-mono text-emerald-400 hidden sm:inline">
                      • ${escapeHtml(prob.complexity)}
                    </span>
                  </div>
                  <div class="flex items-center gap-2">
                    <button onclick="copySolution('${pattern.id}', '${prob.id}')" class="px-2 py-1 rounded text-[11px] font-mono text-slate-300 hover:text-white hover:bg-slate-700 transition-colors">
                      Copy
                    </button>
                  </div>
                </div>

                <!-- Problem Architecture Diagram -->
                <div class="p-4 border-b border-slate-800/90 bg-slate-950/60 overflow-x-auto">
                  <div class="text-[10px] font-mono uppercase tracking-wider text-cyan-400 mb-2">Architecture Diagram</div>
                  ${renderHldDiagram(prob.id, prob.title + ' architecture diagram')}
                </div>

                <!-- Detailed Architecture Breakdown -->
                <div class="p-4 overflow-x-auto">
                  <pre class="text-xs sm:text-[13px] font-mono leading-relaxed text-slate-200 guide-preformatted">${escapeHtml(prob.solution)}</pre>
                </div>
                <div class="px-4 py-2 bg-slate-800/40 dark:bg-slate-900/50 border-t border-slate-800 sm:hidden">
                  <span class="text-[11px] font-mono text-emerald-400">${escapeHtml(prob.complexity)}</span>
                </div>
              </div>
            </div>

            <!-- Advanced Interview Follow-Ups -->
            ${prob.interviewDeepDives && prob.interviewDeepDives.length ? `
          <div class="rounded-xl border border-amber-200/70 dark:border-amber-500/20 bg-amber-50/40 dark:bg-amber-950/15 overflow-hidden">
            <div class="p-4 fade-in">
              <div class="flex items-center justify-between mb-2.5">
                <span class="text-[11px] font-mono font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Advanced Interview Follow-Ups &amp; Bottlenecks
                </span>
              </div>
              <div class="space-y-3">
                ${prob.interviewDeepDives.map(item => `
                      <div class="text-xs sm:text-sm">
                        <p class="font-semibold text-slate-900 dark:text-slate-100">Q: ${escapeHtml(item.q)}</p>
                        <p class="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">A: ${escapeHtml(item.a)}</p>
                      </div>
                    `).join('')}
              </div>
            </div>
          </div>
        ` : ''}

          </div>
        </article>
      `;
}

function renderAll() {
  renderGlobalProgress();
  renderFilterTabs();
  renderSidebar();
  renderMainContent();
}

/**
 * ============================================================================
 * EVENT HANDLERS
 * ============================================================================
 */
window.selectPattern = function(patternId) {
  state.selectedPatternId = patternId;
  state.selectedProblemId = null;
  state.activeTab = 'overview';
  localStorage.setItem(STORAGE_KEYS.SELECTED_PATTERN, patternId);
  state.searchQuery = '';
  resetGuideSearch();
  closeGuideDrawer();
  renderSidebar();
  renderMainContent();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.setActiveTab = function(tabName) {
  state.activeTab = tabName;
  state.selectedProblemId = null;
  renderMainContent();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function openHldProblem(problemId) {
  state.selectedProblemId = problemId;
  renderMainContent();
  document.querySelector('#main-content article h4')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function closeHldProblem() {
  const problemId = state.selectedProblemId;
  state.selectedProblemId = null;
  renderMainContent();
  window.scrollTo(0, 0);
  restoreGuidePracticeFocus(`[data-problem-id="${problemId}"]`);
}

window.toggleRevised = function(problemId) {
  if (state.revisedSet.has(problemId)) {
    state.revisedSet.delete(problemId);
  } else {
    state.revisedSet.add(problemId);
  }
  saveRevised();
  renderGlobalProgress();
  renderSidebar();
  renderMainContent();
};

window.copySolution = function(patternId, problemId) {
  const pat = PATTERNS.find(p => p.id === patternId);
  const prob = pat?.problems.find(pr => pr.id === problemId);
  if (prob) {
    copyTextToClipboard(formatHldDiagram(prob.id) + '\n\n' + prob.solution);
  }
};

// Search & Category Filter Listeners
document.getElementById('guide-search').addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderSidebar();
});

document.querySelectorAll('.filter-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    state.categoryFilter = btn.dataset.filter;
    renderFilterTabs();
    renderSidebar();
  });
});

bindProgressReset('reset-progress-btn', 'This clears all HLD revision progress saved in this browser.', () => {
  state.revisedSet.clear();
  saveRevised();
  renderAll();
  showToast('Revision progress reset');
});

// Initialize Application
renderAll();
