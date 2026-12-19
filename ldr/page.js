/**
 * =========================================================================
 * APPLICATION STATE & PERSISTENCE
 * =========================================================================
 */
const STORAGE_KEYS = {
  PRACTICED: 'staffprep_practiced_v1',
  DRAFTS: 'staffprep_drafts_v1'
};

const state = {
  selectedPatternId: PATTERNS[0].id,
  selectedQuestionId: null, // null means Pattern Overview + Question List view
  pageTab: 'overview',
  activeTab: 'breakdown', // 'breakdown' | 'practice'
  searchQuery: '',
  practiced: loadJSON(STORAGE_KEYS.PRACTICED, {}),
  drafts: loadJSON(STORAGE_KEYS.DRAFTS, {}),
  timer: {
    totalSeconds: 180, // 3 minutes
    elapsedSeconds: 0,
    running: false,
    intervalId: null
  }
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // Ignore storage quota errors gracefully
  }
}

/**
 * =========================================================================
 * HELPER UTILITIES
 * =========================================================================
 */
function getAllQuestions() {
  return PATTERNS.flatMap(p => p.questions.map(q => ({ ...q, patternId: p.id, patternTitle: p.shortTitle, patternNumber: p.number })));
}

function getPatternById(id) {
  return PATTERNS.find(p => p.id === id) || PATTERNS[0];
}

function getQuestionById(patternId, questionId) {
  const p = getPatternById(patternId);
  return p.questions.find(q => q.id === questionId) || null;
}

function getPracticedCount(patternId = null) {
  if (patternId) {
    const p = getPatternById(patternId);
    return p.questions.filter(q => state.practiced[q.id]).length;
  }
  return getAllQuestions().filter(q => state.practiced[q.id]).length;
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Simple markdown-lite formatter for bold (**text**) and inline code (`code`) in model solutions
function formatRichText(text) {
  return escapeHTML(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-slate-900 dark:text-slate-100">$1</strong>')
    .replace(/`(.+?)`/g, '<code class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 text-xs font-mono">$1</code>')
    .replace(/\n\n/g, '</p><p class="mt-3.5 leading-relaxed">');
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * =========================================================================
 * TIMER LOGIC (3-MINUTE PACING TIMER)
 * =========================================================================
 */
function stopTimer() {
  if (state.timer.intervalId) {
    clearInterval(state.timer.intervalId);
    state.timer.intervalId = null;
  }
  state.timer.running = false;
}

function resetTimer() {
  stopTimer();
  state.timer.elapsedSeconds = 0;
  updateTimerDOM();
}

function toggleTimer() {
  if (state.timer.running) {
    stopTimer();
  } else {
    state.timer.running = true;
    state.timer.intervalId = setInterval(() => {
      state.timer.elapsedSeconds += 1;
      updateTimerDOM();
    }, 1000);
  }
  updateTimerDOM();
}

function updateTimerDOM() {
  const display = document.getElementById('timerDisplay');
  const bar = document.getElementById('timerProgressBar');
  const status = document.getElementById('timerStatusText');
  const btn = document.getElementById('timerToggleBtn');
  if (!display || !bar || !btn) return;

  const elapsed = state.timer.elapsedSeconds;
  const total = state.timer.totalSeconds;
  const pct = Math.min((elapsed / total) * 100, 100);

  display.textContent = formatTime(elapsed);
  bar.style.width = `${pct}%`;

  // Color coding for pacing cues
  bar.classList.remove('bg-indigo-600', 'bg-amber-500', 'bg-rose-500');
  display.classList.remove('text-slate-900', 'dark:text-slate-100', 'text-amber-600', 'dark:text-amber-400', 'text-rose-600', 'dark:text-rose-400');

  if (elapsed > total) {
    bar.classList.add('bg-rose-500');
    display.classList.add('text-rose-600', 'dark:text-rose-400');
    if (status) status.textContent = 'Over 3:00 target — wrap up with impact & learnings';
  } else if (elapsed >= 150) {
    bar.classList.add('bg-amber-500');
    display.classList.add('text-amber-600', 'dark:text-amber-400');
    if (status) status.textContent = 'Final 30 seconds — land your measurable impact';
  } else {
    bar.classList.add('bg-indigo-600');
    display.classList.add('text-slate-900', 'dark:text-slate-100');
    if (status) status.textContent = state.timer.running ? 'Pacing on track (3:00 target)' : 'Ready to practice (3:00 target)';
  }

  btn.innerHTML = state.timer.running
    ? `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 9v6m4-6v6"/></svg> Pause`
    : `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/></svg> ${elapsed > 0 ? 'Resume' : 'Start'}`;
}

/**
 * =========================================================================
 * RENDERING: SIDEBAR & PROGRESS
 * =========================================================================
 */
function renderProgress() {
  const total = getAllQuestions().length;
  const done = getPracticedCount();
  renderGuideProgress(done, total, 'done');
}

function renderSidebar() {
  const q = state.searchQuery.trim().toLowerCase();
  const patterns = PATTERNS.filter(pattern => !q ||
    [pattern.title, pattern.tagline].some(text => text.toLowerCase().includes(q))
  );
  const items = patterns.map(pattern => ({
    title: pattern.shortTitle,
    done: getPracticedCount(pattern.id),
    total: pattern.questions.length,
    current: !q && pattern.id === state.selectedPatternId,
    select: () => selectEntry(pattern.id),
  }));
  if (q) {
    const matches = getAllQuestions().filter(item => {
      const haystack = [
        item.title,
        item.coreIdea,
        item.intent,
        item.patternTitle,
        ...item.greenFlags,
        ...item.redFlags
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
    items.push(...matches.map(item => ({
      title: item.title,
      detail: item.patternTitle,
      select: () => selectEntry(item.patternId, item.id),
    })));
  }
  renderGuideList(items);
}

function selectEntry(patternId, questionId = null) {
  state.searchQuery = '';
  state.selectedPatternId = patternId;
  state.selectedQuestionId = questionId;
  state.pageTab = questionId ? 'questions' : 'overview';
  state.activeTab = 'breakdown';
  resetGuideSearch();
  resetTimer();
  closeGuideDrawer();
  renderAll();
  window.scrollTo(0, 0);
}

function renderMain() {
  const container = document.getElementById('mainContainer');
  const pattern = getPatternById(state.selectedPatternId);
  const question = getQuestionById(pattern.id, state.selectedQuestionId);
  const done = getPracticedCount(pattern.id);
  const heading = `
        <div class="guide-heading">
          <p class="mb-2 text-xs font-mono text-slate-500 dark:text-slate-400">${done}/${pattern.questions.length} done</p>
          <h1>${escapeHTML(pattern.title)}</h1>
          <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">${escapeHTML(pattern.tagline)}</p>
        </div>`;
  if (question) renderQuestionDetail(container, pattern, question);
  else renderPatternOverview(container, pattern);
  container.insertAdjacentHTML('afterbegin', heading + guideTabs(state.pageTab, 'Problems', pattern.questions.length, 'setPageTab', 'questions'));
}

function setPageTab(tab) {
  state.pageTab = tab;
  state.selectedQuestionId = null;
  resetTimer();
  renderMain();
  window.scrollTo(0, 0);
}

function renderPatternOverview(container, pattern) {
  container.innerHTML = `
        <div class="space-y-8">
          ${state.pageTab === 'overview' ? `
      <!-- Core Idea Card -->
      <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2.5">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
          Core Idea Behind This Pattern
        </div>
        <p class="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">${escapeHTML(pattern.coreIdea)}</p>
      </section>

      <!-- Scope of Impact -->
      <section class="grid md:grid-cols-2 gap-4">
        <div class="rounded-2xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-5">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Within a Team</span>
            <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">Local Scope</span>
          </div>
          <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-400">${escapeHTML(pattern.scopeContrast.withinTeam)}</p>
        </div>
        <div class="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 p-5">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Across Teams</span>
            <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-600 text-white">Org-Wide Leverage</span>
          </div>
          <p class="text-sm leading-relaxed text-slate-800 dark:text-slate-200 font-medium">${escapeHTML(pattern.scopeContrast.acrossTeams)}</p>
        </div>
      </section>

      <!-- Key Themes & Anti-Patterns -->
      <section class="grid md:grid-cols-2 gap-4">
        <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-3 flex items-center gap-1.5">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Key Themes to Highlight
          </h3>
          <ul class="space-y-2">
            ${pattern.keyThemes.map(t => `
                  <li class="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0"></span>
                    <span>${escapeHTML(t)}</span>
                  </li>
                `).join('')}
          </ul>
        </div>

        <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 mb-3 flex items-center gap-1.5">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
            Common Anti-Patterns to Avoid
          </h3>
          <ul class="space-y-2">
            ${pattern.antiPatterns.map(a => `
                  <li class="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <span class="w-1.5 h-1.5 rounded-full bg-rose-500 mt-2 shrink-0"></span>
                    <span>${escapeHTML(a)}</span>
                  </li>
                `).join('')}
          </ul>
        </div>
      </section>
      ${guidePracticeButton(pattern.questions.length, 'Problems', 'setPageTab', 'questions')}
      ` : `

      <!-- Question List -->
      <section class="space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold">Practice Problems (${pattern.questions.length})</h2>
        </div>

        <div class="grid gap-4">
          ${pattern.questions.map((q, idx) => {
            const isDone = !!state.practiced[q.id];
            const hasDraft = state.drafts[q.id] && Object.values(state.drafts[q.id]).some(v => v && v.trim().length > 0);
            return `
                  <button type="button" data-qid="${q.id}"
                    class="question-card w-full text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-xs hover:shadow-md transition group">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div class="flex items-center gap-2">
                        <span class="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">Q${idx + 1}</span>
                        <span class="text-xs font-medium px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">${escapeHTML(q.difficulty)}</span>
                        ${hasDraft ? `<span class="text-xs font-medium px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">Draft Saved</span>` : ''}
                      </div>
                      <div class="flex items-center gap-2">
                        ${isDone
                          ? `<span class="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg> Done
                        </span>`
                          : `<span class="text-xs text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 font-medium inline-flex items-center gap-1 transition">
                          Deep Dive <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
                        </span>`
                        }
                      </div>
                    </div>
                    <h4 class="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition leading-snug">${escapeHTML(q.title)}</h4>
                    <p class="guide-card-summary mt-2">${escapeHTML(q.coreIdea)}</p>
                  </button>
                `;
          }).join('')}
        </div>
      </section>
      `}
        </div>
      `;

  container.querySelectorAll('.question-card').forEach(card => {
    card.addEventListener('click', () => {
      state.selectedQuestionId = card.dataset.qid;
      state.pageTab = 'questions';
      state.activeTab = 'breakdown';
      resetTimer();
      renderMain();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function openLdrQuestion(questionId) {
  selectEntry(state.selectedPatternId, questionId);
}

function toggleLdrDone(questionId) {
  state.practiced[questionId] = !state.practiced[questionId];
  saveJSON(STORAGE_KEYS.PRACTICED, state.practiced);
  renderProgress();
  renderSidebar();
  renderMain();
}

function closeLdrQuestion() {
  const questionId = state.selectedQuestionId;
  state.selectedQuestionId = null;
  resetTimer();
  renderMain();
  window.scrollTo(0, 0);
  restoreGuidePracticeFocus(`[data-qid="${questionId}"]`);
}

function renderQuestionDetail(container, pattern, q) {
  const isDone = !!state.practiced[q.id];
  const draftObj = state.drafts[q.id] || {};

  container.innerHTML = `
        <div class="space-y-6">
          <!-- Top Breadcrumb & Actions -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            ${guideBackToPractice('closeLdrQuestion')}
            ${guideProblemSwitcher(pattern.questions, q.id, 'openLdrQuestion')}
          </div>

          <!-- Question Header -->
          <div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2 mb-3">
                  <span class="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-indigo-600 text-white">Pattern ${pattern.number}</span>
                  <span class="text-xs font-medium px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${escapeHTML(pattern.shortTitle)}</span>
                  <span class="text-xs font-medium px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">${escapeHTML(q.difficulty)}</span>
                </div>
                <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">${escapeHTML(q.title)}</h2>
              </div>
              ${guideDoneButton(q.id, isDone, 'toggleLdrDone')}
            </div>

            <div class="guide-tabs mt-5" role="group" aria-label="Question views">
              <button type="button" data-tab="breakdown" class="detail-tab-btn guide-tab" aria-pressed="${state.activeTab === 'breakdown'}">Breakdown &amp; solution</button>
              <button type="button" data-tab="practice" class="detail-tab-btn guide-tab" aria-pressed="${state.activeTab === 'practice'}">Practice &amp; draft</button>
            </div>
          </div>

          ${state.activeTab === 'breakdown' ? renderBreakdownTab(q) : renderPracticeTab(q, draftObj)}
        </div>
      `;

  container.querySelectorAll('.detail-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderMain();
      container.querySelector('.detail-tab-btn[aria-pressed="true"]').focus({ preventScroll: true });
    });
  });

  // Wire up practice tab events if active
  if (state.activeTab === 'practice') {
    document.getElementById('timerToggleBtn').addEventListener('click', toggleTimer);
    document.getElementById('timerResetBtn').addEventListener('click', resetTimer);
    updateTimerDOM();

    const saveStatus = document.getElementById('draftSaveStatus');
    container.querySelectorAll('.draft-textarea').forEach(ta => {
      ta.addEventListener('input', () => {
        if (!state.drafts[q.id]) state.drafts[q.id] = {};
        state.drafts[q.id][ta.dataset.stepIndex] = ta.value;
        saveJSON(STORAGE_KEYS.DRAFTS, state.drafts);
        if (saveStatus) {
          saveStatus.textContent = 'Saved just now';
          saveStatus.classList.add('text-emerald-600', 'dark:text-emerald-400');
        }
      });
    });
  }
}

function renderBreakdownTab(q) {
  return `
        <div class="space-y-5">
          <!-- 1 & 2: Core Idea + Interviewer Intent -->
          <div class="grid md:grid-cols-2 gap-4">
            <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">1. Core Idea</div>
              <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${escapeHTML(q.coreIdea)}</p>
            </section>
            <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">2. Interviewer Intent</div>
              <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${escapeHTML(q.intent)}</p>
            </section>
          </div>

          <!-- 3: Target Signals (Green Flags vs Red Flags) -->
          <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">3. Target Signals</div>
            <div class="grid md:grid-cols-2 gap-5">
              <div class="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60 p-4">
                <h4 class="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-3 flex items-center gap-1.5">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                  Strong Leadership Signals (Green Flags)
                </h4>
                <ul class="space-y-2.5">
                  ${q.greenFlags.map(flag => `
                <li class="text-sm text-slate-800 dark:text-slate-200 flex items-start gap-2.5 leading-snug">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                  <span>${escapeHTML(flag)}</span>
                </li>
              `).join('')}
                </ul>
              </div>

              <div class="rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/60 p-4">
                <h4 class="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 mb-3 flex items-center gap-1.5">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                  Weak / Red Flags
                </h4>
                <ul class="space-y-2.5">
                  ${q.redFlags.map(flag => `
                <li class="text-sm text-slate-800 dark:text-slate-200 flex items-start gap-2.5 leading-snug">
                  <span class="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0"></span>
                  <span>${escapeHTML(flag)}</span>
                </li>
              `).join('')}
                </ul>
              </div>
            </div>
          </section>

          <!-- 4: Recommended Answer Format -->
          <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">4. Recommended Answer Format</div>
              <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70">${escapeHTML(q.formatName)} (~3m total)</span>
            </div>
            <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              ${q.formatSteps.map((step, i) => `
            <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 flex flex-col">
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-xs font-bold text-slate-900 dark:text-white">${i + 1}. ${escapeHTML(step.label)}</span>
                <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 shrink-0">${escapeHTML(step.time)}</span>
              </div>
              <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">${escapeHTML(step.prompt)}</p>
            </div>
          `).join('')}
            </div>
          </section>

          <!-- 5: Model Leadership-Focused Solution -->
          <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">5. Model Leadership-Focused Solution</div>
              <span class="text-xs text-slate-500 dark:text-slate-400">Authentic narrative with scope, trade-offs & measurable impact</span>
            </div>
            <div class="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300">
              <p class="leading-relaxed">${formatRichText(q.modelSolution)}</p>
            </div>
          </section>
        </div>
      `;
}

function renderPracticeTab(q, draftObj) {
  return `
        <div class="space-y-6">
          <!-- 3-Minute Pacing Timer -->
          <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">3-Minute Pacing Timer</div>
                <p id="timerStatusText" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Ready to practice (3:00 target)</p>
              </div>
              <div class="flex items-center gap-3">
                <div id="timerDisplay" class="font-mono text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">00:00</div>
                <button id="timerToggleBtn" type="button" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition">
                  Start
                </button>
                <button id="timerResetBtn" type="button" class="px-3 py-2 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition">
                  Reset
                </button>
              </div>
            </div>
            <div class="mt-4 w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div id="timerProgressBar" class="h-full rounded-full bg-indigo-600 transition-all duration-300" style="width: 0%"></div>
            </div>
          </section>

          <!-- Structured Story Draft Workspace -->
          <section class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h3 class="text-base font-bold text-slate-900 dark:text-white">Draft Your Story — ${escapeHTML(q.formatName)}</h3>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Outline bullet points for each section. Your notes save automatically to this browser.</p>
              </div>
              <span id="draftSaveStatus" class="text-xs font-medium text-slate-400 dark:text-slate-500">Auto-save enabled</span>
            </div>

            <div class="space-y-4">
              ${q.formatSteps.map((step, idx) => `
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label for="draft-step-${idx}" class="text-sm font-semibold text-slate-800 dark:text-slate-200">${idx + 1}. ${escapeHTML(step.label)}</label>
                <span class="text-xs font-medium text-indigo-600 dark:text-indigo-400">Target: ${escapeHTML(step.time)}</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mb-2">${escapeHTML(step.prompt)}</p>
              <textarea id="draft-step-${idx}" data-step-index="${idx}" rows="3"
                placeholder="Jot down your key bullet points, metrics, and trade-offs..."
                class="draft-textarea w-full rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none p-3 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 transition">${escapeHTML(draftObj[idx] || '')}</textarea>
            </div>
          `).join('')}
            </div>
          </section>
        </div>
      `;
}

function renderAll() {
  renderProgress();
  renderSidebar();
  renderMain();
}

document.getElementById('guide-search').addEventListener('input', event => {
  state.searchQuery = event.target.value;
  renderSidebar();
});

renderAll();
