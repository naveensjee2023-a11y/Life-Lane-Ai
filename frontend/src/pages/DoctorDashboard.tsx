import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  Clock3,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Siren,
  UserRound,
  XCircle,
} from 'lucide-react';
import { LiveMap } from '../components/LiveMap';
import { TripCard } from '../components/TripCard';
import {
  Button,
  Card,
  DataRow,
  EmptyState,
  Field,
  Modal,
  ProgressRing,
  SectionHeading,
  SeverityBadge,
  Spinner,
  StatCard,
  StatusBadge,
  cn,
  inputClass,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime, titleCase } from '../lib/format';
import { useHospital, useStaff, useTrip, useTrips } from '../lib/queries';
import type { TripDetail } from '../types';

export function DoctorDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const tripsQuery = useTrips();
  const staffQuery = useStaff(user?.hospital_id);
  const hospitalQuery = useHospital(user?.hospital_id);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const [declineOpen, setDeclineOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const staff = staffQuery.data || [];
  const myStaff = staff.find((member) => member.user_id === user?.id);
  const activeTrips = (tripsQuery.data || []).filter((trip) => trip.status === 'active' || trip.status === 'arrived');
  const assignedTrips = activeTrips.filter((trip) => trip.assigned_doctor?.user_id === user?.id);
  const queue = assignedTrips.length ? assignedTrips : activeTrips;
  const selectedTripId = queue.some((trip) => trip.id === selectedId) ? selectedId : queue[0]?.id;
  const tripQuery = useTrip(selectedTripId);
  const trip = tripQuery.data as TripDetail | undefined;
  const isAssigned = Boolean(trip?.assigned_doctor && trip.assigned_doctor.user_id === user?.id);

  const invalidateAll = async () => {
    await Promise.all(
      ['trips', 'trip', 'staff', 'notifications', 'hospital', 'hospitals', 'admin-overview'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };

  const doctorResponse = async (accept: boolean) => {
    if (!trip) return;
    setBusy(accept ? 'accept' : 'decline');
    setError('');
    try {
      await api(`/trips/${trip.id}/doctor-response`, {
        method: 'POST',
        body: JSON.stringify({ accept }),
      });
      await invalidateAll();
      setDeclineOpen(false);
      pushToast(
        accept ? 'Assignment accepted. Begin pre-arrival preparation.' : 'Assignment declined. Hospital command has been notified.',
        accept ? 'success' : 'info',
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update assignment';
      if (accept) pushToast(message, 'error');
      else setError(message);
    } finally {
      setBusy('');
    }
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
      pushToast(status === 'ready' ? 'Clinical team marked ready for patient arrival.' : 'Preparation started.', 'success');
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

  const confirmHandover = async (event: FormEvent) => {
    event.preventDefault();
    if (!trip) return;
    setBusy('handover');
    setError('');
    try {
      await api(`/trips/${trip.id}/handover`, {
        method: 'POST',
        body: JSON.stringify({ notes: notes || undefined }),
      });
      await invalidateAll();
      setHandoverOpen(false);
      setNotes('');
      pushToast('Clinical handover confirmed. Emergency completed.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm handover');
    } finally {
      setBusy('');
    }
  };

  const pendingCount = assignedTrips.filter((item) => item.doctor_status === 'pending').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Emergency medicine</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">Clinical response desk</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.full_name} · {myStaff?.specialization || 'Emergency physician'} · {hospitalQuery.data?.name || 'Hospital'}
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
        <StatCard label="Assigned emergencies" value={assignedTrips.length} hint={`${pendingCount} awaiting acceptance`} icon={<Siren size={20} />} accent="rose" />
        <StatCard label="Selected ETA" value={trip ? `${trip.eta_minutes} min` : '—'} hint={trip ? `${trip.distance_km} km remaining` : 'No active case'} icon={<Clock3 size={20} />} accent="amber" />
        <StatCard label="Patient readiness" value={trip ? `${trip.readiness}%` : '—'} hint="Hospital preparation score" icon={<HeartPulse size={20} />} accent="teal" />
        <StatCard label="Ward queue" value={activeTrips.length} hint="All incoming emergencies" icon={<Activity size={20} />} accent="brand" />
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
                    {isAssigned ? <StatusBadge status={trip.doctor_status} /> : <StatusBadge status="unassigned" />}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin size={12} /> {trip.ambulance.code} → {trip.hospital.name} · ETA {trip.eta_minutes} min
                  </p>
                </div>
                {isAssigned && trip.doctor_status === 'pending' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" icon={<XCircle size={14} />} onClick={() => { setError(''); setDeclineOpen(true); }}>
                      Decline
                    </Button>
                    <Button size="sm" icon={<CheckCircle2 size={14} />} loading={busy === 'accept'} onClick={() => doctorResponse(true)}>
                      Accept assignment
                    </Button>
                  </div>
                )}
                {isAssigned && trip.doctor_status === 'accepted' && trip.status !== 'completed' && (
                  <Button variant="success" size="sm" icon={<ShieldCheck size={14} />} onClick={() => { setNotes(''); setError(''); setHandoverOpen(true); }}>
                    Confirm handover
                  </Button>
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
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><UserRound size={18} /></div>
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
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Pre-arrival clinical brief</p>
                  <div className="mt-2 space-y-2">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Ambulance clinical note</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{trip.clinical_notes || 'No additional note supplied.'}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Patient note</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{trip.patient?.notes || 'No patient note supplied.'}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Activated</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{formatDateTime(trip.started_at)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {isAssigned && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                  <div>
                    <p className="text-xs font-bold text-ink">Preparation status</p>
                    <p className="text-[11px] text-slate-500">Updates readiness and notifies hospital command.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busy === 'preparing'}
                      disabled={trip.doctor_status !== 'accepted' || trip.doctor_prep_status === 'preparing' || trip.doctor_prep_status === 'ready'}
                      onClick={() => updatePrep('preparing')}
                    >
                      Start preparing
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      icon={<CheckCircle2 size={14} />}
                      loading={busy === 'ready'}
                      disabled={trip.doctor_status !== 'accepted' || trip.doctor_prep_status === 'ready'}
                      onClick={() => updatePrep('ready')}
                    >
                      Team ready
                    </Button>
                    <StatusBadge status={trip.doctor_prep_status} />
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card className="p-6">
              <EmptyState
                icon={<Stethoscope size={30} />}
                title="No emergency assigned"
                message="You are on duty. A hospital administrator can assign you to an incoming emergency; new assignments appear here immediately."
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
                    item.assigned_doctor?.user_id === user?.id
                      ? <span className="rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-700">Assigned to you</span>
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
            <SectionHeading title="Readiness for this case" subtitle="Shared with hospital command and the ambulance crew." />
            <div className="mt-4 flex flex-col items-center">
              <ProgressRing value={trip?.readiness || 0} />
              <p className="mt-2 text-center text-[11px] text-slate-500">
                {trip ? `${trip.hospital.name} preparation score` : 'No active case selected'}
              </p>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Assignment</span>
                <StatusBadge status={trip?.doctor_status || 'unassigned'} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Clinical prep</span>
                <StatusBadge status={trip?.doctor_prep_status || 'pending'} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Nursing prep</span>
                <StatusBadge status={trip?.nurse_prep_status || 'pending'} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-xs font-semibold text-slate-600">Ambulance</span>
                <StatusBadge status={trip?.status || 'offline'} />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Care team" subtitle="Assigned by hospital command." />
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
            <SectionHeading title="Junction status" subtitle="Traffic control clearance along the route." />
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

          <Card className="p-5">
            <SectionHeading title="Clinical safety" />
            <div className="mt-3 space-y-2 text-[11px] leading-5 text-slate-500">
              <p className="flex items-start gap-2"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-teal-600" /> Confirm patient identity before accepting handover.</p>
              <p className="flex items-start gap-2"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-teal-600" /> Review transmitted notes before marking the team ready.</p>
              <p className="flex items-start gap-2"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-teal-600" /> Handover confirmation closes the emergency and releases the team.</p>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={declineOpen}
        title="Decline emergency assignment"
        subtitle="Hospital command will be notified and must reassign the patient."
        onClose={() => setDeclineOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeclineOpen(false)}>Keep assignment</Button>
            <Button variant="danger" loading={busy === 'decline'} onClick={() => doctorResponse(false)}>Confirm decline</Button>
          </div>
        }
      >
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-6 text-rose-700">
          Declining is appropriate only when you cannot safely take the case. The hospital administrator receives a critical
          notification to reassign another available doctor.
        </div>
        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
      </Modal>

      <Modal
        open={handoverOpen}
        title="Confirm clinical handover"
        subtitle={trip ? `${trip.patient?.name || 'Patient'} · ${trip.trip_code}` : 'Select an emergency first.'}
        onClose={() => setHandoverOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setHandoverOpen(false)}>Cancel</Button>
            <Button variant="success" loading={busy === 'handover'} icon={<ShieldCheck size={16} />} onClick={() => (document.getElementById('doctor-handover-form') as HTMLFormElement | null)?.requestSubmit()}>
              Confirm handover
            </Button>
          </div>
        }
      >
        <form id="doctor-handover-form" onSubmit={confirmHandover} className="space-y-4">
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
            <p className="text-xs font-bold text-teal-800">Completing {titleCase(trip?.severity || 'the')} emergency</p>
            <p className="mt-1 text-[11px] leading-5 text-teal-700">
              This confirms the patient was received, closes the trip and releases the ambulance and care team.
            </p>
          </div>
          <Field label="Handover notes">
            <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} placeholder="Patient received; vitals stable; treatment plan initiated." />
          </Field>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
