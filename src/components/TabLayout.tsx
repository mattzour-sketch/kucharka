import { NavLink, Outlet } from 'react-router-dom';
import { useBackupReminder } from '../features/backup/useBackupReminder';
import Icon, { type IconName } from './ui/Icon';
import { cx } from './ui/cx';
import { TAB_RAIL } from './ui/layout';

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Recepty', icon: 'book' },
  { to: '/potraviny', label: 'Potraviny', icon: 'apple' },
  { to: '/vic', label: 'Víc', icon: 'menu' },
];

/** Cesty obrazovek se spodní lištou / bočním panelem (plovoucí lišty se podle nich posouvají). */
export const TAB_PATHS = tabs.map((tab) => tab.to);

/**
 * Layout se spodní navigační lištou (SPEC 6.1). Od 1024 px (`lg`) je tentýž `<nav>` úzký
 * panel u levého okraje – všechno navíc je za prefixem `lg:`, pod ním se nic nemění.
 */
export default function TabLayout() {
  const backupDue = useBackupReminder().due;

  return (
    <div className={cx('min-h-dvh pb-16 lg:pb-0', TAB_RAIL.contentPad)}>
      <Outlet />
      <nav
        aria-label="Navigace"
        className={cx(
          'fixed inset-x-0 bottom-0 z-20 border-t border-stone-200/80 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95',
          'lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:border-r lg:border-t-0',
          TAB_RAIL.width,
        )}
      >
        <div className="mx-auto flex max-w-md lg:mx-0 lg:max-w-none lg:flex-col lg:gap-2 lg:pt-3">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end
              className={({ isActive }) =>
                cx(
                  'group flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-1.5 text-[11px] font-semibold transition focus-visible:outline-none lg:flex-none lg:py-2',
                  isActive
                    ? 'text-brand dark:text-brand-light'
                    : 'text-stone-600 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {/* Aktivní záložka = tónovaná pilulka pod ikonou; barva textu sama nestačí. */}
                  <span
                    className={cx(
                      'relative flex h-8 w-16 items-center justify-center rounded-full transition group-focus-visible:ring-2 group-focus-visible:ring-brand/50',
                      isActive && 'bg-brand/10 dark:bg-brand-bright/25',
                    )}
                  >
                    <Icon name={tab.icon} className="h-6 w-6" />
                    {tab.to === '/vic' && backupDue ? (
                      <span
                        className="absolute right-3.5 top-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-stone-950"
                        aria-hidden
                      />
                    ) : null}
                  </span>
                  {tab.label}
                  {tab.to === '/vic' && backupDue ? <span className="sr-only"> (záloha je stará)</span> : null}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
