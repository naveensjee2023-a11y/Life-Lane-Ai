import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  ChevronDown,
  CircleUserRound,
  Clock3,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  ShieldCheck,
  Siren,
  X,
} from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, roleHome } from '../lib/api';
import { relativeTime, titleCase } from '../lib/format';
import { useNotifications } from '../lib/queries';
import { useLiveSocket } from '../lib/useLiveSocket';
import type { Role } from '../types';
import { cn, Spinner, StatusBadge } from './ui';

const roleMeta: Record<Role, { label: string; dashboard: string; icon: typeof LayoutDashboard }> = {
  admin: { label: 'System administrator', dashboard: 'System command', icon: ShieldCheck },
  driver: { label: 'Ambulance driver', dashboard: 'Ambulance console', icon: Siren },
  traffic: { label: 'Traffic control', dashboard: 'Traffic control', icon: Radio },
  hospital_admin: { label: 'Hospital administrator', dashboard: 'Hospital command', icon: Activity },
  doctor: { label: 'Emergency doctor', dashboard: 'Clinical desk', icon: Activity },
  nurse: { label: 'Nursing officer', dashboard: 'Nursing bay', icon: Activity },
};

const pageTitles: Record<string, string> = {
  '/app/dashboard': 'Role dashboard',
  '/app/ambulance': 'Ambulance console',
  '/app/traffic': 'Traffic clearance center',
  '/app/hospital': 'Hospital command center',
  '/app/doctor': 'Clinical response desk',
  '/app/nurse': 'Nursing preparation bay',
  '/app/admin': 'System command center',
  '/app/notifications': 'Notifications',
  '/app/history': 'Emergency history',
};

function BellMenu() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const notifications = useNotifications();

  const markAll = async () => {
    try {
      await api('/notifications/read-all', { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      pushToast('All notifications marked as read.', 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not update notifications.', 'error');
    }
  };

  const unread = notifications.data?.unread || 0;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-brand-200 hover:text-brand-700"
        aria-label="Open notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[440]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-[450] w-[min(370px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <p className="text-sm font-extrabold text-ink">Notifications</p>
                <p className="text-[11px] text-slate-400">{unread} unread updates</p>
              </div>
              <button
                type="button"
                onClick={markAll}
                className="text-[11px] font-bold text-brand-700 hover:text-brand-800"
              >
                Mark all read
              </button>
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              {notifications.isLoading ? (
                <Spinner label="Loading alerts" />
              ) : notifications.data?.items.length ? (
                notifications.data.items.slice(0, 7).map((item) => (
                  <Link
                    key={item.id}
                    to="/app/notifications"
                    onClick={() => setOpen(false)}
                    className={cn(
                      'block border-b border-slate-100 px-4 py-3 transition last:border-0 hover:bg-slate-50',
                      !item.is_read && 'bg-brand-50/40',
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          'mt-1 h-2 w-2 shrink-0 rounded-full',
                          item.severity === 'critical'
                            ? 'bg-rose-500'
                            : item.severity === 'warning'
                              ? 'bg-amber-500'
                              : 'bg-brand-500',
                        )}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-700">{item.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-5 text-slate-500">{item.message}</p>
                        <p className="mt-1 text-[10px] font-semibold text-slate-400">{relativeTime(item.created_at)}</p>
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="px-4 py-8 text-center text-xs text-slate-400">No notifications yet.</div>
              )}
            </div>
            <Link
              to="/app/notifications"
              onClick={() => setOpen(false)}
              className="block bg-slate-50 px-4 py-3 text-center text-xs font-bold text-brand-700 hover:bg-slate-100"
            >
              View all notifications
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const socketStatus = useLiveSocket();
  const notifications = useNotifications();

  if (!user) return null;
  const meta = roleMeta[user.role];
  const RoleIcon = meta.icon;
  const dashboardPath = roleHome(user.role);

  const navItems = [
    { to: dashboardPath, label: meta.dashboard, icon: LayoutDashboard, end: true },
    { to: '/app/notifications', label: 'Notifications', icon: Bell, badge: notifications.data?.unread || 0 },
    { to: '/app/history', label: 'Emergency history', icon: History },
  ];

  const title =
    pageTitles[location.pathname] ||
    (location.pathname.startsWith('/app/') ? titleCase(location.pathname.split('/').pop() || 'Dashboard') : 'Dashboard');

  return (
    <div className="min-h-screen bg-[#f4f7fb]">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-[520] flex w-[272px] flex-col bg-ink text-white transition-transform duration-300 lg:translate-x-0',
          navOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-[72px] items-center gap-3 border-b border-white/10 px-5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-teal-300 ring-1 ring-white/10">
            <Activity size={21} />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight">LifeLane AI</div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Emergency network</div>
          </div>
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mx-4 mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-teal-400/15 text-teal-300">
              <RoleIcon size={17} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{meta.label}</p>
              <p className="truncate text-[10px] text-slate-400">{user.hospital_name || 'Citywide operations'}</p>
            </div>
          </div>
        </div>

        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          <p className="px-3 pb-1 pt-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-500">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.end ? location.pathname === item.to : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setNavOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition',
                  active ? 'bg-white text-ink shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon size={17} className={active ? 'text-brand-600' : 'text-slate-400'} />
                <span className="flex-1">{item.label}</span>
                {Boolean(item.badge) && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          <div className="mt-5 rounded-2xl border border-teal-400/15 bg-teal-400/[0.07] p-3.5">
            <div className="flex items-center gap-2 text-teal-300">
              <Clock3 size={15} />
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Simulation mode</span>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Signal clearance is simulated. Real integration requires traffic department infrastructure approval.
            </p>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut size={17} className="text-slate-400" />
            Sign out
          </button>
        </div>
      </aside>

      {navOpen && <div className="fixed inset-0 z-[510] bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={() => setNavOpen(false)} />}

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-[420] flex h-[72px] items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu size={19} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-tight text-ink">{title}</h1>
            <p className="hidden text-[11px] font-medium text-slate-400 sm:block">
              {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date())}
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 sm:flex">
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  socketStatus === 'live' ? 'bg-teal-500' : socketStatus === 'connecting' ? 'bg-amber-500' : 'bg-slate-300',
                )}
              />
              <span className="text-[11px] font-bold text-slate-600">
                {socketStatus === 'live' ? 'Live sync' : socketStatus === 'connecting' ? 'Connecting' : 'Offline'}
              </span>
            </div>
            <BellMenu />
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((value) => !value)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2 transition hover:border-brand-200"
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-[11px] font-extrabold text-white">
                  {user.full_name
                    .split(' ')
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join('')}
                </span>
                <span className="hidden max-w-[130px] truncate text-xs font-bold text-slate-700 md:block">{user.full_name}</span>
                <ChevronDown size={14} className="text-slate-400" />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-[440]" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 top-12 z-[450] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
                    <div className="border-b border-slate-100 p-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                          <CircleUserRound size={19} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{user.full_name}</p>
                          <p className="truncate text-xs text-slate-500">{user.email}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="text-slate-400">Role</span>
                        <StatusBadge status={user.role} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 sm:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
