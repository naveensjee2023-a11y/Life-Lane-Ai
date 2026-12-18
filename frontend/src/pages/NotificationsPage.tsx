import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CheckCircle2, Info, Siren, TriangleAlert } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  SectionHeading,
  Spinner,
  StatCard,
  StatusBadge,
  Tabs,
  cn,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime, relativeTime } from '../lib/format';
import { useNotifications } from '../lib/queries';
import type { NotificationItem } from '../types';

const severityIcon = {
  critical: Siren,
  warning: TriangleAlert,
  info: Info,
};

const severityStyle = {
  critical: 'border-rose-200 bg-rose-50/60',
  warning: 'border-amber-200 bg-amber-50/50',
  info: 'border-slate-200 bg-white',
};

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const notifications = useNotifications();
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState('');

  const items = notifications.data?.items || [];
  const unread = notifications.data?.unread || 0;
  const critical = items.filter((item) => item.severity === 'critical').length;
  const filtered = items.filter((item) => (filter === 'unread' ? !item.is_read : filter === 'critical' ? item.severity === 'critical' : true));

  const markRead = async (item: NotificationItem) => {
    if (item.is_read) return;
    setBusy(`read-${item.id}`);
    try {
      await api(`/notifications/${item.id}/read`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not mark notification.', 'error');
    } finally {
      setBusy('');
    }
  };

  const markAll = async () => {
    setBusy('all');
    try {
      await api('/notifications/read-all', { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      pushToast('All notifications marked as read.', 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not update notifications.', 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Inbox</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">Targeted operational updates for your role and hospital.</p>
        </div>
        <Button variant="secondary" icon={<CheckCheck size={16} />} loading={busy === 'all'} onClick={markAll} disabled={!unread}>
          Mark all read
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Unread updates" value={unread} hint="Requires attention" icon={<Bell size={20} />} accent="brand" />
        <StatCard label="Critical notices" value={critical} hint="In current inbox" icon={<Siren size={20} />} accent="rose" />
        <StatCard label="Total loaded" value={items.length} hint="Most recent 60" icon={<CheckCircle2 size={20} />} accent="teal" />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading title="Message center" subtitle="Click any unread notification to mark it read." />
          <Tabs
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'all', label: 'All', count: items.length },
              { value: 'unread', label: 'Unread', count: unread },
              { value: 'critical', label: 'Critical', count: critical },
            ]}
          />
        </div>

        <div className="mt-4 space-y-2">
          {notifications.isLoading ? (
            <Spinner label="Loading notifications" />
          ) : filtered.length ? (
            filtered.map((item) => {
              const Icon = severityIcon[item.severity];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => markRead(item)}
                  disabled={busy === `read-${item.id}`}
                  className={cn(
                    'group flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition hover:border-brand-200 hover:shadow-card',
                    severityStyle[item.severity],
                    !item.is_read && 'ring-1 ring-brand-100',
                  )}
                >
                  <div
                    className={cn(
                      'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                      item.severity === 'critical'
                        ? 'bg-rose-100 text-rose-700'
                        : item.severity === 'warning'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-brand-50 text-brand-700',
                    )}
                  >
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn('text-sm text-ink', item.is_read ? 'font-semibold' : 'font-extrabold')}>{item.title}</p>
                      {!item.is_read && <span className="h-2 w-2 rounded-full bg-brand-500" />}
                      <StatusBadge status={item.severity} />
                    </div>
                    <p className="mt-1 text-xs leading-6 text-slate-600">{item.message}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-400">
                      <span>{relativeTime(item.created_at)}</span>
                      <span>·</span>
                      <span>{formatDateTime(item.created_at)}</span>
                      {item.trip_id && <span>· Trip #{item.trip_id}</span>}
                      {item.role_target && <span>· {item.role_target.replace(/_/g, ' ')}</span>}
                    </div>
                  </div>
                  {!item.is_read && (
                    <span className="mt-1 hidden text-[10px] font-bold text-brand-700 group-hover:block">Mark read</span>
                  )}
                </button>
              );
            })
          ) : (
            <EmptyState
              icon={<CheckCheck size={28} />}
              title="You are all caught up"
              message={filter === 'unread' ? 'No unread notifications remain.' : 'No notifications match this view.'}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
