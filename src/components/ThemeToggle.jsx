import { SunIcon, MoonIcon } from './Icons';

export default function ThemeToggle({ theme, onToggleTheme }) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-btn"
      onClick={onToggleTheme}
      title={isDark ? 'Ganti ke Mode Sun' : 'Ganti ke Mode Dark'}
      aria-label={isDark ? 'Ganti ke Mode Sun' : 'Ganti ke Mode Dark'}
    >
      {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
    </button>
  );
}
