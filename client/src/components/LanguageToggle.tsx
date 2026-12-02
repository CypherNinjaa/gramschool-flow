import { useApp } from '../context/AppContext';

interface LanguageToggleProps {
  variant?: 'header' | 'light';
}

export function LanguageToggle({ variant = 'light' }: LanguageToggleProps) {
  const { language, toggleLanguage } = useApp();

  const isCompact = variant === 'header';

  return (
    <button
      type="button"
      onClick={() => void toggleLanguage()}
      aria-label={language === 'hi' ? 'Switch language to English' : 'भाषा हिन्दी में बदलें'}
      className={`inline-flex items-center rounded-lg border border-stoneRule bg-raised p-1 text-xs font-medium transition-colors duration-150 ${
        isCompact ? 'h-9' : 'h-10'
      }`}
    >
      <span
        className={`px-2.5 py-1 rounded-md transition-colors duration-150 ${
          language === 'hi'
            ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(31,27,22,0.06)]'
            : 'text-mutedStone hover:text-ink'
        }`}
      >
        हिन्दी
      </span>
      <span
        className={`px-2.5 py-1 rounded-md transition-colors duration-150 ${
          language === 'en'
            ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(31,27,22,0.06)]'
            : 'text-mutedStone hover:text-ink'
        }`}
      >
        EN
      </span>
    </button>
  );
}
