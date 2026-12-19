const guideCodeExtensions = { cpp: 'cpp', java: 'java', python: 'py', typescript: 'ts' };
const guideCodeRequests = new Map();

const guideCodeKeywords = {
  cpp: 'alignas alignof auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false float for friend if inline int long namespace new nullptr private protected public return short signed sizeof static struct switch template this throw try typedef typename union unsigned using virtual void volatile while',
  java: 'abstract assert boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long native new null package private protected public record return short static super switch synchronized this throw throws transient true try var void volatile while',
  python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield',
  typescript: 'abstract any as async await boolean break case catch class const constructor continue declare default delete do else enum export extends false finally for from function get if implements import in instanceof interface let new null number private protected public readonly return set static string super switch this throw true try type typeof undefined var void while',
};

const guideCodeTypes = {
  cpp: 'array deque list map optional pair priority_queue queue set shared_ptr size_t stack string tuple unique_ptr unordered_map unordered_set vector',
  java: 'ArrayList Arrays Boolean Character Collection Collections Comparator Deque Double HashMap HashSet Integer List Long Map Object Optional PriorityQueue Queue Set String Thread TreeMap TreeSet',
  python: 'bool dict float int list set str tuple List Optional Tuple',
  typescript: 'Array Map Promise Record Set unknown never',
};

const guideCodeQuoted = String.raw`"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'`;
const guideCodePythonStrings = String.raw`(?:[rRuUbBfF]{1,2})?(?:"""(?:\\[\s\S]|(?!""")[\s\S])*"""|'''(?:\\[\s\S]|(?!''')[\s\S])*'''|${guideCodeQuoted})`;
const guideCodeTokens = Object.fromEntries(Object.keys(guideCodeExtensions).map(language => {
  const comment = language === 'python' ? String.raw`#[^\n]*` : String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/`;
  const preprocessor = language === 'cpp' ? String.raw`|(?<preprocessor>^[\t ]*#[^\n]*)` : '';
  const string = language === 'python' ? guideCodePythonStrings
    : language === 'typescript' ? guideCodeQuoted + '|`(?:\\\\[\\s\\S]|[^`\\\\])*`' : guideCodeQuoted;
  const number = String.raw`\b(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d[\d_]*)?)[uUlLfFn]*\b`;
  const operator = String.raw`<=>|>>>=?|<<=?|>>=?|->\*?|::|\.\.\.|=>|[=!<>+*/%&|^?:-]=|&&|\|\||\+\+|--|\?\.|\?\?|\*\*|//`;
  return [language, new RegExp(String.raw`(?<comment>${comment})${preprocessor}|(?<string>${string})|(?<number>${number})|(?<operator>${operator})|(?<word>[A-Za-z_$][\w$]*)`, 'gm')];
}));

function highlightGuideCode(source, language) {
  const keywords = new Set(guideCodeKeywords[language].split(' '));
  const types = new Set(guideCodeTypes[language].split(' '));
  const lines = source.split('\n');
  const highlighted = lines.map(() => '');
  let lineIndex = 0;
  let end = 0;

  function append(text, kind) {
    for (const [offset, part] of text.split('\n').entries()) {
      if (offset) lineIndex++;
      if (!part) continue;
      const escaped = escapeSiteText(part);
      highlighted[lineIndex] += kind ? `<span class="guide-token-${kind}">${escaped}</span>` : escaped;
    }
  }

  for (const match of source.matchAll(guideCodeTokens[language])) {
    const [token] = match;
    append(source.slice(end, match.index));
    const kind = Object.keys(match.groups).find(name => name !== 'word' && match.groups[name] !== undefined)
      || (keywords.has(token) ? 'keyword' : types.has(token) ? 'type' : '');
    append(token, kind);
    end = match.index + token.length;
  }
  append(source.slice(end));

  return highlighted.map((content, index) => {
    // Keep the terminating newline as text without drawing an extra blank row.
    if (!lines[index] && index === lines.length - 1) return '';
    let indent = 0;
    for (const char of lines[index].match(/^[ \t]*/)[0]) {
      indent += char === '\t' ? 4 - indent % 4 : 1;
    }
    return `<span class="guide-code-line" style="--source-indent:${indent}ch">${content || '<br>'}</span>`;
  }).join('\n');
}

function guideCodeBlock(id, language, group = 'solutions') {
  const source = `./examples/${group}/${encodeURIComponent(id)}.${guideCodeExtensions[language]}`;
  return `<pre class="guide-code guide-preformatted" aria-busy="true"><code class="language-${language}" data-code-source="${source}" data-language="${language}">Loading code…</code></pre>`;
}

function fetchGuideCode(source) {
  if (!guideCodeRequests.has(source)) {
    const request = fetch(source)
      .then(response => {
        if (!response.ok) throw new Error(`Unable to load ${source}: ${response.status}`);
        return response.text();
      })
      .then(text => text.replace(/\r\n?/g, '\n'))
      .catch(error => {
        guideCodeRequests.delete(source);
        throw error;
      });
    guideCodeRequests.set(source, request);
  }
  return guideCodeRequests.get(source);
}

async function copyGuideCode(source) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(source);
    return;
  }
  const previousFocus = document.activeElement;
  const textarea = document.createElement('textarea');
  textarea.value = source;
  textarea.style.cssText = 'position: fixed; opacity: 0';
  document.body.append(textarea);
  textarea.select();
  try {
    if (!document.execCommand('copy')) throw new Error('Copy failed');
  } finally {
    textarea.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

function mountGuideCode(container, showToast) {
  for (const code of container.querySelectorAll('[data-code-source]')) {
    const button = code.closest('[data-code-example]').querySelector('[data-copy-code]');
    if (location.protocol === 'file:') {
      code.textContent = 'Open the site through a local HTTP server to load code examples.';
      code.parentElement.removeAttribute('aria-busy');
      continue;
    }
    fetchGuideCode(code.dataset.codeSource)
      .then(source => {
        if (!code.isConnected) return;
        code.innerHTML = highlightGuideCode(source, code.dataset.language);
        button.disabled = false;
        button.addEventListener('click', async () => {
          try {
            await copyGuideCode(source);
            showToast('Copied to clipboard');
          } catch {
            showToast('Unable to copy automatically');
          }
        });
      })
      .catch(() => {
        if (code.isConnected) code.textContent = 'Unable to load this code example.';
      })
      .finally(() => code.parentElement.removeAttribute('aria-busy'));
  }
}
