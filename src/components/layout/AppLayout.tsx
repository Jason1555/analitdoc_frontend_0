import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ru } from '@/i18n/ru';
import { HealthIndicator } from './HealthIndicator';

const NAV_ITEMS = [
  { to: '/documents', label: ru.app.nav.documents },
  { to: '/vehicles', label: ru.app.nav.vehicles },
  { to: '/routes', label: ru.app.nav.routes },
] as const;

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink">
      <header className="sticky top-0 z-30 border-b border-ink/20 bg-bg">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 h-14">
          <NavLink
            to="/documents"
            className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            {ru.app.brand}
          </NavLink>

          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-accent text-ink border border-ink font-semibold'
                      : 'text-muted hover:text-ink hover:bg-surface border border-transparent'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <HealthIndicator />
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
}
