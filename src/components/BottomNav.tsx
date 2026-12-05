import React from 'react';
import { Bookmark, CalendarClock, Compass, Layers, User } from 'lucide-react';
import { ActiveTab } from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  savedCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  savedCount,
}) => {
  const items: Array<{
    id: ActiveTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'feed', label: 'Feed', icon: Layers },
    { id: 'on-this-day', label: 'On This Day', icon: CalendarClock },
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'stash', label: 'Stash', icon: Bookmark, badge: savedCount },
    { id: 'profile', label: 'Progress', icon: User },
  ];

  return (
    <nav className="pb-safe z-30 shrink-0 border-t border-slate-200/80 bg-white/90 px-1.5 pt-2 backdrop-blur-xl dark:border-white/10 dark:bg-[#0e121b]/92">
      <div className="mx-auto grid max-w-md grid-cols-5 gap-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition active:scale-95 ${
                active
                  ? 'text-amber-500 dark:text-amber-400'
                  : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <div className="relative">
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-slate-950">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="whitespace-nowrap text-[9.5px] font-semibold leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
