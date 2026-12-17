import React from 'react';
import { useLanguage, type Language } from '../../i18n';

interface LanguageSwitcherProps {
  variant?: 'light' | 'dark' | 'subtle';
  size?: 'sm' | 'md';
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'light',
  size = 'sm',
  className = '',
}) => {
  const { lang, setLang } = useLanguage();

  const wrapperStyles =
    variant === 'dark'
      ? 'bg-white/10 border border-white/15'
      : variant === 'subtle'
      ? 'bg-slate-100 border border-slate-200'
      : 'bg-[#F0F7FF] border border-slate-200';

  const getBtnClass = (target: Language) => {
    const active = lang === target;
    const pad = size === 'md' ? 'px-2.5 py-1.5 text-xs' : 'px-2 py-1 text-[11px]';
    if (variant === 'dark') {
      return `${pad} font-semibold rounded-md transition-colors cursor-pointer ${
        active ? 'bg-white text-[#172554] shadow-xs' : 'text-white/75 hover:text-white'
      }`;
    }
    return `${pad} font-semibold rounded-md transition-colors cursor-pointer ${
      active
        ? 'bg-[#2F70F2] text-white shadow-xs'
        : 'text-slate-600 hover:text-[#171E24]'
    }`;
  };

  return (
    <div
      role="group"
      aria-label={lang === 'id' ? 'Pilih Bahasa' : 'Select Language'}
      className={`inline-flex items-center rounded-lg p-0.5 shrink-0 ${wrapperStyles} ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang('id')}
        aria-pressed={lang === 'id'}
        title="Bahasa Indonesia"
        className={getBtnClass('id')}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        title="English"
        className={getBtnClass('en')}
      >
        EN
      </button>
    </div>
  );
};
