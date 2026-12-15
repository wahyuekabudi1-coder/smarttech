import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbNode {
  label: string;
  href?: string;
}

interface PageBreadcrumbProps {
  items: BreadcrumbNode[];
  onNavigate?: (path: string) => void;
  variant?: 'light' | 'dark';
  className?: string;
}

/**
 * Shared semantic breadcrumb component with consistent right-pointing chevrons (→).
 * Keeps vertical alignment exact across desktop and mobile without wrapping breakage.
 */
export const PageBreadcrumb: React.FC<PageBreadcrumbProps> = ({
  items,
  onNavigate,
  variant = 'light',
  className = '',
}) => {
  if (!items.length) return null;

  const isDark = variant === 'dark';

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex flex-wrap items-center gap-1.5 text-xs font-medium ${
        isDark ? 'text-white/75' : 'text-slate-500'
      } ${className}`}
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
              {idx > 0 && (
                <ChevronRight
                  className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-white/40' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
              )}
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={`truncate ${
                    isDark ? 'text-white font-semibold' : 'text-[#171E24] font-semibold'
                  }`}
                >
                  {item.label}
                </span>
              ) : (
                <a
                  href={item.href}
                  onClick={(e) => {
                    if (onNavigate && item.href) {
                      e.preventDefault();
                      onNavigate(item.href);
                    }
                  }}
                  className={`transition-colors whitespace-nowrap ${
                    isDark ? 'hover:text-white' : 'hover:text-[#2F70F2]'
                  }`}
                >
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
