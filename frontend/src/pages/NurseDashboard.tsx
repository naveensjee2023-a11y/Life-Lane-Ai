import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bed,
  CheckCircle2,
  Clock3,
  Droplets,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Siren,
  Stethoscope,
  UserRound,
  Wind,
} from 'lucide-react';
import { LiveMap } from '../components/LiveMap';
import { TripCard } from '../components/TripCard';
import {
  Button,
  Card,
  DataRow,
  EmptyState,
  ProgressRing,
  SectionHeading,
  SeverityBadge,
  Spinner,
  StatCard,
  StatusBadge,
  cn,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { useHospital, useStaff, useTrip, useTrips } from '../lib/queries';
import type { TripDetail } from '../types';

export function NurseDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const tripsQuery = useTrips();
  const staffQuery = useStaff(user?.hospital_id);
  const hospitalQuery = useHospital(user?.hospital_id);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState('');

  const staff = staffQuery.data || [];
  const myStaff = staff.find((member) => member.user_id === user?.id);
  const activeTrips = (tripsQuery.data || []).filter((trip) => trip.status === 'active' || trip.status === 'arrived');
  const assignedTrips = activeTrips.filter((trip) => trip.assigned_nurse?.user_id === user?.id);
  const queue = assignedTrips.length ? assignedTrips : activeTrips;
  const selectedTripId = queue.some((trip) => trip.id === selectedId) ? selectedId : queue[0]?.id;
  const tripQuery = useTrip(selectedTripId);
  const trip = tripQuery.data as TripDetail | undefined;
  const isAssigned = Boolean(trip?.assigned_nurse && trip.assigned_nurse.user_id === user?.id);

  const invalidateAll = async () => {
    await Promise.all(
      ['trips', 'trip', 'staff', 'notifications', 'hospital', 'hospitals', 'admin-overview'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };

  const updatePrep = async (status: 'preparing' | 'ready') => {
    if (!trip) return;
    setBusy(status);
    try {
      await api(`/trips/${trip.id}/prep`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await invalidateAll();
      pushToast(status === 'ready' ? 'Bay marked ready. Hospital command can see the updated readiness.' : 'Bay preparation started.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update preparation.', 'error');
    } finally {
      setBusy('');
    }
  };

  const updateAvailability = async (status: 'available' | 'busy' | 'off_duty') => {
    if (!myStaff) return;
    setBusy('availability');
    try {
      await api(`/staff/${myStaff.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await invalidateAll();
      pushToast(`Availability updated to ${status.replace('_', ' ')}.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update availability.', 'error');
    } finally {
      setBusy('');
    }
  };

  const resources = hospitalQuery.data?.resources;
  const prepProgress = trip?.nurse_prep_status === 'ready' ? 100 : trip?.nurse_prep_status === 'preparing' ? 55 : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Nursing operations</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">Nursing preparation bay</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.full_name} · {myStaff?.department || 'Emergency nursing'} · {hospitalQuery.data?.name || 'Hospital'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">My availability</span>
          <StatusBadge status={myStaff?.availability || 'off_duty'} />
          <Button
            size="sm"
            variant="secondary"
            loading={busy === 'availability'}
            onClick={() => updateAvailability(myStaff?.availability === 'available' ? 'off_duty' : 'available')}
          >
            {myStaff?.availability === 'available' ? 'Go off duty' : 'Go on duty'}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Assigned patients" value={assignedTrips.length} hint="Active incoming cases" icon={<Siren size={20} />} accent="rose" />
        <StatCard label="Incoming ETA" value={trip ? `${trip.eta_minutes} min` : '—'} hint={trip ? trip.ambulance.code : 'No active case'} icon={<Clock3 size={20} />} accent="amber" />
        <StatCard label="Bay readiness" value={`${trip?.readiness ?? 0}%`} hint="Combined hospital score" icon={<ShieldCheck size={20} />} accent="teal" />
        <StatCard label="Ward queue" value={activeTrips.length} hint="All incoming patients" icon={<Activity size={20} />} accent="brand" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {trip ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-ink">{trip.trip_code}</h2>
                    <SeverityBadge severity={trip.severity} />
                    <StatusBadge status={trip.status} />
                    {isAssigned ? <StatusBadge status={trip.nurse_status} /> : <StatusBadge status="unassigned" />}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin size={12} /> {trip.ambulance.code} → {trip.hospital.name} · ETA {trip.eta_minutes} min
                  </p>
                </div>
                {isAssigned && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busy === 'preparing'}
                      disabled={trip.nurse_prep_status === 'preparing' || trip.nurse_prep_status === 'ready'}
                      onClick={() => updatePrep('preparing')}
                    >
                      Start preparing
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      icon={<CheckCircle2 size={14} />}
                      loading={busy === 'ready'}
                      disabled={trip.nurse_prep_status === 'ready'}
                      onClick={() => updatePrep('ready')}
                    >
                      Bay ready
                    </Button>
                  </div>
                )}
              </div>

              <div className="p-3">
                <LiveMap trip={trip} height="320px" />
              </div>

              <div className="grid gap-5 border-t border-slate-100 p-5 md:grid-cols-2">
                {trip.patient ? (
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><UserRound size={18} /></div>
                        <div>
                          <p className="text-sm font-extrabold text-ink">{trip.patient.name}</p>
                          <p className="text-xs text-slate-500">{trip.patient.age} years · {trip.patient.gender} · {trip.patient.blood_group}</p>
                        </div>
                      </div>
                      <SeverityBadge severity={trip.patient.severity} />
                    </div>
                    <div className="mt-3">
                      <DataRow label="Condition" value={trip.patient.condition} />
                      <DataRow label="Contact" value={trip.patient.contact || '—'} />
                      <DataRow label="Patient notes" value={trip.patient.notes || '—'} />
                    </div>
                  </div>
                ) : (
                  <EmptyState title="Patient details unavailable" message="Patient information is restricted for this role." />
                )}
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Bay preparation checklist</p>
                  <div className="mt-2 space-y-2">
                    <div className={cn('flex items-center justify-between gap-2 rounded-xl border p-3', trip.nurse_prep_status !== 'pending' ? 'border-teal-200 bg-teal-50/60' : 'border-slate-200')}>
                      <span className="text-xs font-semibold text-slate-700">Preparation started</span>
                      {trip.nurse_prep_status !== 'pending' ? <CheckCircle2 size={16} className="text-teal-600" /> : <span className="text-[10px] font-bold text-slate-400">Pending</span>}
                    </div>
                    <div className={cn('flex items-center justify-between gap-2 rounded-xl border p-3', trip.nurse_prep_status === 'ready' ? 'border-teal-200 bg-teal-50/60' : 'border-slate-200')}>
                      <span className="text-xs font-semibold text-slate-700">Bay and equipment ready</span>
                      {trip.nurse_prep_status === 'ready' ? <CheckCircle2 size={16} className="text-teal-600" /> : <span className="text-[10px] font-bold text-slate-400">Pending</span>}
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Clinical note from crew</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{trip.clinical_notes || 'No additional note supplied.'}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Activated</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{formatDateTime(trip.started_at)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-6">
              <EmptyState
                icon={<HeartPulse size={30} />}
                title="No preparation assignment"
                message="You are available. When hospital command assigns you to an incoming patient, the preparation workflow appears here."
              />
            </Card>
          )}

          <Card className="p-5">
            <SectionHeading title="Department emergencies" subtitle="All active incoming patients at your hospital." />
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {activeTrips.map((item) => (
                <TripCard
                  key={item.id}
                  trip={item}
                  selected={item.id === selectedTripId}
                  onClick={() => setSelectedId(item.id)}
                  actions={
                    item.assigned_nurse?.user_id === user?.id
                      ? <span className="rounded-full bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-700">Assigned to you</span>
                      : undefined
                  }
                />
              ))}
              {!activeTrips.length && <div className="md:col-span-2"><EmptyState title="No incoming patients" message="The emergency department is currently clear." /></div>}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Bay preparation" subtitle="Your progress is visible to the care team." />
            <div className="mt-4 flex flex-col items-center">
              <ProgressRing value={prepProgress} label="Bay prep" />
              <p className="mt-2 text-center text-[11px] text-slate-500">
                {trip ? `${trip.patient?.name || 'Patient'} · ${trip.patient?.condition || 'Incoming'}` : 'No active case'}
              </p>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Nursing status</span>
                <StatusBadge status={trip?.nurse_status || 'unassigned'} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Bay prep</span>
                <StatusBadge status={trip?.nurse_prep_status || 'pending'} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Doctor prep</span>
                <StatusBadge status={trip?.doctor_prep_status || 'pending'} />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Hospital resources" subtitle="Availability at the receiving hospital." />
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { label: 'ICU', value: resources ? `${resources.icu_available}/${resources.icu_total}` : '—', icon: Bed },
                { label: 'ER', value: resources ? `${resources.er_available}/${resources.er_total}` : '—', icon: Activity },
                { label: 'Ventilators', value: resources ? `${resources.ventilator_available}/${resources.ventilator_total}` : '—', icon: Wind },
                { label: 'Blood', value: resources?.blood_units ?? '—', icon: Droplets },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-xl bg-slate-50 p-3 text-center">
                    <Icon size={15} className="mx-auto text-slate-400" />
                    <p className="mt-1 text-sm font-extrabold text-ink">{item.value}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Care team" subtitle="Assigned to this emergency." />
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700"><Stethoscope size={16} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-ink">{trip?.assigned_doctor?.name || 'No doctor assigned'}</p>
                  <p className="text-[11px] text-slate-500">{trip?.assigned_doctor?.specialization || 'Emergency medicine'}</p>
                </div>
                <StatusBadge status={trip?.doctor_status || 'unassigned'} />
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-teal-50 text-teal-700"><HeartPulse size={16} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-ink">{trip?.assigned_nurse?.name || 'No nurse assigned'}</p>
                  <p className="text-[11px] text-slate-500">{trip?.assigned_nurse?.department || 'Nursing team'}</p>
                </div>
                <StatusBadge status={trip?.nurse_status || 'unassigned'} />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Junction status" subtitle="Live traffic clearance along the route." />
            <div className="mt-3 space-y-2">
              {trip?.junctions.map((junction) => (
                <div key={junction.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink">{junction.name}</p>
                    <p className="text-[10px] text-slate-500">{junction.eta_minutes} min</p>
                  </div>
                  <StatusBadge status={junction.clearance_status} />
                </div>
              ))}
              {!trip?.junctions.length && <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">No junction plan available.</p>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
