import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Ambulance,
  Building2,
  CheckCircle2,
  Clock3,
  FileClock,
  Gauge,
  HeartPulse,
  Search,
  ShieldCheck,
  Siren,
  ToggleLeft,
  ToggleRight,
  UserCog,
  Users,
} from 'lucide-react';
import { BarChart, DonutChart } from '../components/charts';
import { TripCard } from '../components/TripCard';
import {
  Button,
  Card,
  DataRow,
  EmptyState,
  Field,
  Modal,
  SectionHeading,
  Spinner,
  StatCard,
  StatusBadge,
  Tabs,
  cn,
  inputClass,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime, titleCase } from '../lib/format';
import { useAdminOverview, useAdminUsers, useAuditLogs, useHospitals } from '../lib/queries';
import type { Role, User } from '../types';

const roleOptions: { value: Role; label: string }[] = [
  { value: 'admin', label: 'System administrator' },
  { value: 'driver', label: 'Ambulance driver' },
  { value: 'traffic', label: 'Traffic control' },
  { value: 'hospital_admin', label: 'Hospital administrator' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'nurse', label: 'Nurse' },
];

const requiredHospitalRoles: Role[] = ['hospital_admin', 'doctor', 'nurse'];

function roleAccent(role: string) {
  if (role === 'admin') return 'bg-violet-50 text-violet-700';
  if (role === 'driver') return 'bg-rose-50 text-rose-700';
  if (role === 'traffic') return 'bg-amber-50 text-amber-700';
  if (role === 'hospital_admin') return 'bg-brand-50 text-brand-700';
  if (role === 'doctor') return 'bg-teal-50 text-teal-700';
  return 'bg-slate-100 text-slate-600';
}

export function AdminDashboard() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [editUser, setEditUser] = useState<User | null>(null);
  const [form, setForm] = useState({ role: 'driver' as Role, hospital_id: '', is_active: true });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const overview = useAdminOverview();
  const usersQuery = useAdminUsers(search, roleFilter);
  const auditQuery = useAuditLogs();
  const hospitalsQuery = useHospitals();
  const data = overview.data;

  const invalidateAdmin = async () => {
    await Promise.all(
      ['admin-overview', 'admin-users', 'audit-logs', 'hospitals', 'notifications'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };

  const openEdit = (member: User) => {
    setEditUser(member);
    setForm({ role: member.role, hospital_id: member.hospital_id ? String(member.hospital_id) : '', is_active: member.is_active });
    setError('');
  };

  const saveUser = async (event: FormEvent) => {
    event.preventDefault();
    if (!editUser) return;
    setBusy('user');
    setError('');
    try {
      const payload: Record<string, unknown> = {
        role: form.role,
        is_active: form.is_active,
      };
      if (form.hospital_id) payload.hospital_id = Number(form.hospital_id);
      await api(`/admin/users/${editUser.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      await invalidateAdmin();
      setEditUser(null);
      pushToast('User access updated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user');
    } finally {
      setBusy('');
    }
  };

  const toggleUser = async (member: User) => {
    setBusy(`toggle-${member.id}`);
    try {
      await api(`/admin/users/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !member.is_active }),
      });
      await invalidateAdmin();
      pushToast(`${member.full_name} ${member.is_active ? 'disabled' : 'enabled'}.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update user.', 'error');
    } finally {
      setBusy('');
    }
  };

  if (overview.isLoading) {
    return (
      <Card>
        <Spinner label="Loading system command center" />
      </Card>
    );
  }

  if (!data) {
    return <EmptyState title="Admin data unavailable" message="The system overview could not be loaded. Please refresh." />;
  }

  const kpis = data.kpis;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">System command</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">Network operations center</h1>
          <p className="mt-1 text-sm text-slate-500">Citywide ambulances, hospitals, emergency demand and governance.</p>
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'overview', label: 'Overview' },
            { value: 'users', label: 'Users', count: kpis.total_users },
            { value: 'audit', label: 'Audit trail', count: auditQuery.data?.length },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Active emergencies" value={kpis.active_trips} hint={`${kpis.active_ambulances} ambulances en route`} icon={<Siren size={20} />} accent="rose" />
            <StatCard label="Average ETA" value={`${kpis.avg_eta_minutes} min`} hint={`${kpis.avg_response_minutes} min avg completed response`} icon={<Clock3 size={20} />} accent="amber" />
            <StatCard label="Network readiness" value={`${kpis.avg_readiness}%`} hint={`${kpis.total_hospitals} hospitals connected`} icon={<HeartPulse size={20} />} accent="teal" />
            <StatCard label="Junction clearance" value={`${kpis.junction_clearance_rate}%`} hint={`${kpis.junctions_monitored} monitored junctions`} icon={<ShieldCheck size={20} />} accent="brand" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Ambulance fleet" value={kpis.total_ambulances} hint={`${kpis.active_ambulances} active now`} icon={<Ambulance size={20} />} accent="brand" />
            <StatCard label="Connected hospitals" value={kpis.total_hospitals} hint="Live resource feeds" icon={<Building2 size={20} />} accent="teal" />
            <StatCard label="Platform users" value={kpis.total_users} hint={`${kpis.traffic_users} traffic controllers`} icon={<Users size={20} />} accent="violet" />
            <StatCard label="Pending traffic alerts" value={kpis.pending_alerts} hint="Awaiting acknowledgement" icon={<Gauge size={20} />} accent="rose" />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
            <Card className="p-5">
              <SectionHeading title="Emergency demand" subtitle="Trips started across the last seven days." />
              <div className="mt-4">
                <BarChart labels={data.weekly.labels} values={data.weekly.trips} />
              </div>
            </Card>
            <Card className="p-5">
              <SectionHeading title="Severity mix" subtitle="All recorded emergency trips." />
              <div className="mt-4">
                <DonutChart
                  data={data.severity_distribution.map((item) => ({ key: item.severity, label: titleCase(item.severity), value: item.count }))}
                  centerLabel="Trips"
                />
              </div>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <Card className="p-5">
              <SectionHeading title="Active emergencies" subtitle="Real-time demand across the network." />
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {data.active_trips.map((trip) => <TripCard key={trip.id} trip={trip} />)}
                {!data.active_trips.length && <div className="md:col-span-2"><EmptyState icon={<CheckCircle2 size={26} />} title="No active emergencies" message="The network is currently clear." /></div>}
              </div>
            </Card>

            <Card className="p-5">
              <SectionHeading title="Hospital network" subtitle="Capacity and incoming load." />
              <div className="mt-4 space-y-3">
                {data.hospitals.map((hospital) => (
                  <div key={hospital.id} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-ink">{hospital.name}</p>
                        <p className="text-[10px] text-slate-500">{hospital.city} · {hospital.available_doctors} doctors / {hospital.available_nurses} nurses</p>
                      </div>
                      <span className="rounded-full bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700">{hospital.incoming_trips} incoming</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-slate-50 p-2">
                        <p className="text-sm font-extrabold text-ink">{hospital.resources?.icu_available ?? 0}</p>
                        <p className="text-[9px] font-bold uppercase text-slate-400">ICU free</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2">
                        <p className="text-sm font-extrabold text-ink">{hospital.resources?.er_available ?? 0}</p>
                        <p className="text-[9px] font-bold uppercase text-slate-400">ER free</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2">
                        <p className="text-sm font-extrabold text-ink">{hospital.resources?.ventilator_available ?? 0}</p>
                        <p className="text-[9px] font-bold uppercase text-slate-400">Vents</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card className="p-5">
              <SectionHeading title="Ambulance fleet" subtitle="Live vehicle state across the network." />
              <div className="mt-4 max-h-[360px] space-y-2 overflow-y-auto pr-1">
                {data.ambulances.map((ambulance) => (
                  <div key={ambulance.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <div className="grid h-9 w-9 place-items-center rounded-lg bg-rose-50 text-rose-700"><Ambulance size={16} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink">{ambulance.code}</p>
                      <p className="text-[10px] text-slate-500">{ambulance.vehicle_number} · {ambulance.driver_name || 'No driver'}</p>
                    </div>
                    <StatusBadge status={ambulance.status} />
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <SectionHeading title="Recent emergency activity" subtitle="Latest trips recorded on the platform." />
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      <th className="pb-2 pr-3">Trip</th>
                      <th className="pb-2 pr-3">Severity</th>
                      <th className="pb-2 pr-3">Status</th>
                      <th className="pb-2 text-right">Started</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_trips.slice(0, 8).map((trip) => (
                      <tr key={trip.id} className="border-b border-slate-100 last:border-0">
                        <td className="py-2.5 pr-3">
                          <p className="font-bold text-ink">{trip.trip_code}</p>
                          <p className="text-[10px] text-slate-500">{trip.ambulance.code} → {trip.hospital.name}</p>
                        </td>
                        <td className="py-2.5 pr-3"><StatusBadge status={trip.severity} /></td>
                        <td className="py-2.5 pr-3"><StatusBadge status={trip.status} /></td>
                        <td className="py-2.5 text-right text-slate-500">{formatDateTime(trip.started_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}

      {tab === 'users' && (
        <Card className="p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeading title="User directory" subtitle="Manage role access, hospital assignment and account state." />
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name or email"
                  className={cn(inputClass, 'h-10 w-56 pl-9')}
                />
              </div>
              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className={cn(inputClass, 'h-10 w-44')}>
                <option value="">All roles</option>
                {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            {usersQuery.isLoading ? (
              <Spinner label="Loading users" />
            ) : (
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <th className="pb-2 pr-3">User</th>
                    <th className="pb-2 pr-3">Role</th>
                    <th className="pb-2 pr-3">Hospital</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {usersQuery.data?.map((member) => (
                    <tr key={member.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-[11px] font-extrabold text-slate-600">
                            {member.full_name.split(' ').slice(0, 2).map((part) => part[0]).join('')}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-ink">{member.full_name}</p>
                            <p className="truncate text-[10px] text-slate-500">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <span className={cn('rounded-full px-2 py-1 text-[10px] font-bold', roleAccent(member.role))}>{titleCase(member.role)}</span>
                      </td>
                      <td className="py-3 pr-3 text-slate-600">{member.hospital_name || '—'}</td>
                      <td className="py-3 pr-3">
                        <span className={cn('rounded-full px-2 py-1 text-[10px] font-bold', member.is_active ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500')}>
                          {member.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(member)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50"
                          >
                            Edit access
                          </button>
                          <button
                            type="button"
                            disabled={busy === `toggle-${member.id}`}
                            onClick={() => toggleUser(member)}
                            className={cn('rounded-lg px-2 py-1.5 text-[10px] font-bold disabled:opacity-50', member.is_active ? 'text-rose-600 hover:bg-rose-50' : 'text-teal-700 hover:bg-teal-50')}
                          >
                            {member.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!usersQuery.isLoading && !usersQuery.data?.length && <EmptyState title="No users found" message="Try changing the search or role filter." />}
          </div>
        </Card>
      )}

      {tab === 'audit' && (
        <Card className="p-5">
          <SectionHeading title="Audit trail" subtitle="Immutable operational events across authentication, dispatch, clinical and traffic workflows." />
          <div className="mt-4 overflow-x-auto">
            {auditQuery.isLoading ? (
              <Spinner label="Loading audit logs" />
            ) : (
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <th className="pb-2 pr-3">Action</th>
                    <th className="pb-2 pr-3">Entity</th>
                    <th className="pb-2 pr-3">Detail</th>
                    <th className="pb-2 pr-3">User</th>
                    <th className="pb-2 text-right">When</th>
                  </tr>
                </thead>
                <tbody>
                  {auditQuery.data?.map((log) => (
                    <tr key={log.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 pr-3">
                        <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">{log.action}</span>
                      </td>
                      <td className="py-3 pr-3 text-slate-600">{log.entity}{log.entity_id ? ` #${log.entity_id}` : ''}</td>
                      <td className="max-w-[340px] truncate py-3 pr-3 text-slate-500">{log.detail || '—'}</td>
                      <td className="py-3 pr-3 font-semibold text-slate-700">{log.user}</td>
                      <td className="py-3 text-right text-slate-500">{formatDateTime(log.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!auditQuery.isLoading && !auditQuery.data?.length && <EmptyState title="No audit events" message="Operational events will be recorded here." />}
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(editUser)}
        title="Edit user access"
        subtitle={editUser ? `${editUser.full_name} · ${editUser.email}` : ''}
        onClose={() => setEditUser(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button loading={busy === 'user'} onClick={() => (document.getElementById('edit-user-form') as HTMLFormElement | null)?.requestSubmit()}>Save changes</Button>
          </div>
        }
      >
        <form id="edit-user-form" onSubmit={saveUser} className="space-y-4">
          <Field label="Role">
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as Role })} className={inputClass}>
              {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </Field>
          <Field label="Hospital" hint={requiredHospitalRoles.includes(form.role) ? 'Required for hospital roles' : 'Optional'}>
            <select value={form.hospital_id} onChange={(event) => setForm({ ...form, hospital_id: event.target.value })} className={inputClass}>
              <option value="">No hospital</option>
              {hospitalsQuery.data?.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
            </select>
          </Field>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
            <span>
              <span className="block text-xs font-bold text-ink">Account active</span>
              <span className="block text-[11px] text-slate-500">Disabled accounts cannot sign in.</span>
            </span>
            <input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} className="h-5 w-5" />
          </label>
          <div className="rounded-xl bg-slate-50 p-3">
            <DataRow label="Current role" value={titleCase(editUser?.role || '')} />
            <DataRow label="Current hospital" value={editUser?.hospital_name || '—'} />
            <DataRow label="User ID" value={`#${editUser?.id}`} />
          </div>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
