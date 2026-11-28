const themeKey = 'pattern_theme';
try {
  const savedTheme = localStorage.getItem(themeKey)
    ?? localStorage.getItem('staffprep_theme_v1')
    ?? localStorage.getItem('lld_hub_theme_v1');
  document.documentElement.classList.toggle('dark', savedTheme !== 'light');
} catch {
  // Keep the default theme if browser storage is unavailable.
}

if (window.tailwind) {
  window.tailwind.config = {
    darkMode: 'class',
    theme: {
      extend: {
        fontFamily: {
          sans: ['Inter', 'system-ui', 'sans-serif'],
          mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
        },
      },
    },
  };
}
