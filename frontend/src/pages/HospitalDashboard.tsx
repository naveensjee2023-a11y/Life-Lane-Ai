import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bed,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  HeartPulse,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Stethoscope,
  Users,
  Wind,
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
  Tabs,
  cn,
  inputClass,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime, titleCase } from '../lib/format';
import { useHospital, useStaff, useTrip, useTrips } from '../lib/queries';
import type { HospitalResources, StaffMember, TripDetail } from '../types';

const emptyResources: HospitalResources = {
  icu_total: 0,
  icu_available: 0,
  er_total: 0,
  er_available: 0,
  ventilator_total: 0,
  ventilator_available: 0,
  blood_units: 0,
};

export function HospitalDashboard() {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id ?? null;
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const hospitalQuery = useHospital(hospitalId);
  const staffQuery = useStaff(hospitalId);
  const tripsQuery = useTrips();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [staffFilter, setStaffFilter] = useState('all');
  const [busy, setBusy] = useState('');
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [resForm, setResForm] = useState<HospitalResources>(emptyResources);
  const [staffForm, setStaffForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'doctor',
    department: '',
    specialization: '',
    phone: '',
  });
  const [assignForm, setAssignForm] = useState({ doctor_id: '', nurse_id: '' });
  const [handoverNotes, setHandoverNotes] = useState('');
  const [error, setError] = useState('');

  const hospital = hospitalQuery.data;
  const staff = staffQuery.data || [];
  const activeTrips = (tripsQuery.data || []).filter((trip) => trip.status === 'active' || trip.status === 'arrived');
  const selectedTripId = activeTrips.some((trip) => trip.id === selectedId) ? selectedId : activeTrips[0]?.id;
  const tripQuery = useTrip(selectedTripId);
  const trip = tripQuery.data as TripDetail | undefined;

  useEffect(() => {
    if (hospital?.resources) setResForm(hospital.resources);
  }, [hospital?.resources]);

  const invalidateAll = async () => {
    await Promise.all(
      ['hospitals', 'hospital', 'staff', 'trips', 'trip', 'notifications', 'admin-overview', 'traffic-overview'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
    if (hospitalId) await queryClient.invalidateQueries({ queryKey: ['hospital', hospitalId] });
  };

  const openResources = () => {
    setResForm(hospital?.resources || emptyResources);
    setError('');
    setResourcesOpen(true);
  };

  const saveResources = async (event: FormEvent) => {
    event.preventDefault();
    if (!hospitalId) return;
    setBusy('resources');
    setError('');
    try {
      await api(`/hospitals/${hospitalId}/resources`, {
        method: 'PATCH',
        body: JSON.stringify(resForm),
      });
      await invalidateAll();
      setResourcesOpen(false);
      pushToast('Hospital resources updated. Live readiness recalculated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update resources');
    } finally {
      setBusy('');
    }
  };

  const saveStaff = async (event: FormEvent) => {
    event.preventDefault();
    if (!hospitalId) return;
    setBusy('staff');
    setError('');
    try {
      await api(`/hospitals/${hospitalId}/staff`, {
        method: 'POST',
        body: JSON.stringify({
          ...staffForm,
          specialization: staffForm.specialization || undefined,
          phone: staffForm.phone || undefined,
        }),
      });
      await invalidateAll();
      setStaffOpen(false);
      setStaffForm({ full_name: '', email: '', password: '', role: 'doctor', department: '', specialization: '', phone: '' });
      pushToast('Staff account created and added to the rota.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add staff');
    } finally {
      setBusy('');
    }
  };

  const setAvailability = async (member: StaffMember, status: 'available' | 'off_duty') => {
    setBusy(`staff-${member.id}`);
    try {
      await api(`/staff/${member.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await invalidateAll();
      pushToast(`${member.name} marked ${status.replace('_', ' ')}.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update availability.', 'error');
    } finally {
      setBusy('');
    }
  };

  const assignStaff = async (event: FormEvent) => {
    event.preventDefault();
    if (!trip) return;
    setBusy('assign');
    setError('');
    try {
      await api(`/trips/${trip.id}/assign-staff`, {
        method: 'POST',
        body: JSON.stringify({
          doctor_id: assignForm.doctor_id ? Number(assignForm.doctor_id) : undefined,
          nurse_id: assignForm.nurse_id ? Number(assignForm.nurse_id) : undefined,
        }),
      });
      await invalidateAll();
      setAssignOpen(false);
      setAssignForm({ doctor_id: '', nurse_id: '' });
      pushToast('Care team assigned. Doctor and nurse were notified.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign staff');
    } finally {
      setBusy('');
    }
  };

  const markArrived = async () => {
    if (!trip) return;
    setBusy('arrive');
    try {
      await api(`/trips/${trip.id}/arrive`, { method: 'POST' });
      await invalidateAll();
      pushToast('Arrival confirmed. Prepare for patient handover.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not confirm arrival.', 'error');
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
        body: JSON.stringify({ notes: handoverNotes || undefined }),
      });
      await invalidateAll();
      setHandoverOpen(false);
      setHandoverNotes('');
      pushToast('Handover confirmed. Emergency completed and care team released.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm handover');
    } finally {
      setBusy('');
    }
  };

  const openAssign = () => {
    setAssignForm({ doctor_id: '', nurse_id: '' });
    setError('');
    setAssignOpen(true);
  };

  if (!hospitalId) {
    return <EmptyState title="No hospital linked" message="This hospital administrator account is not linked to a hospital. Contact a system administrator." />;
  }

  if (hospitalQuery.isLoading) {
    return (
      <Card>
        <Spinner label="Loading hospital command center" />
      </Card>
    );
  }

  const resources = hospital?.resources;
  const visibleStaff = staff.filter((member) => (staffFilter === 'all' ? true : member.role === staffFilter));
  const availableDoctors = staff.filter((member) => member.role === 'doctor' && member.is_available && member.availability === 'available');
  const availableNurses = staff.filter((member) => member.role === 'nurse' && member.is_available && member.availability === 'available');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Hospital command</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">{hospital?.name || 'Hospital command center'}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1"><MapPin size={13} /> {hospital?.address}</span>
            <span className="hidden sm:inline">·</span>
            <span>Code {hospital?.code}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Pencil size={15} />} onClick={openResources}>Update resources</Button>
          <Button icon={<Plus size={16} />} onClick={() => { setError(''); setStaffOpen(true); }}>Add staff</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Incoming emergencies" value={activeTrips.length} hint={`${trip?.ambulance.code || 'No'} selected`} icon={<ClipboardCheck size={20} />} accent="rose" />
        <StatCard label="ICU beds" value={resources ? `${resources.icu_available}/${resources.icu_total}` : '—'} hint="Available / total" icon={<Bed size={20} />} accent="brand" />
        <StatCard label="ER capacity" value={resources ? `${resources.er_available}/${resources.er_total}` : '—'} hint="Available / total" icon={<Activity size={20} />} accent="teal" />
        <StatCard label="Available staff" value={`${availableDoctors.length}D / ${availableNurses.length}N`} hint="Doctors / nurses" icon={<Users size={20} />} accent="violet" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Incoming patients" subtitle="Select an emergency to coordinate staff, arrival and handover." />
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {activeTrips.map((active) => (
                <TripCard
                  key={active.id}
                  trip={active}
                  selected={active.id === selectedTripId}
                  onClick={() => setSelectedId(active.id)}
                />
              ))}
              {!activeTrips.length && (
                <div className="md:col-span-2">
                  <EmptyState icon={<HeartPulse size={26} />} title="No incoming patients" message="New emergency notifications from ambulances will appear here." />
                </div>
              )}
            </div>
          </Card>

          {trip && (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-ink">{trip.trip_code}</h2>
                    <SeverityBadge severity={trip.severity} />
                    <StatusBadge status={trip.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{trip.ambulance.code} · ETA {trip.eta_minutes} min · {trip.distance_km} km out</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" icon={<Users size={14} />} onClick={openAssign}>Assign staff</Button>
                  {trip.status === 'active' && (
                    <Button variant="dark" size="sm" loading={busy === 'arrive'} onClick={markArrived}>Confirm arrival</Button>
                  )}
                  <Button variant="success" size="sm" icon={<CheckCircle2 size={14} />} onClick={() => { setHandoverNotes(''); setError(''); setHandoverOpen(true); }}>
                    Confirm handover
                  </Button>
                </div>
              </div>

              <div className="grid gap-0 lg:grid-cols-[1.15fr_0.85fr]">
                <div className="p-3">
                  <LiveMap trip={trip} height="330px" />
                </div>
                <div className="border-t border-slate-100 p-5 lg:border-l lg:border-t-0">
                  <div className="flex flex-col items-center">
                    <ProgressRing value={trip.readiness} size={120} stroke={10} />
                    <p className="mt-2 text-center text-[11px] text-slate-500">Readiness for {trip.patient?.name || 'incoming patient'}</p>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Stethoscope size={15} className="text-brand-600" />
                          <div>
                            <p className="text-xs font-bold text-ink">{trip.assigned_doctor?.name || 'No doctor assigned'}</p>
                            <p className="text-[10px] text-slate-500">{trip.assigned_doctor?.specialization || 'Select a doctor'}</p>
                          </div>
                        </div>
                        <StatusBadge status={trip.doctor_status} />
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Activity size={15} className="text-teal-600" />
                          <div>
                            <p className="text-xs font-bold text-ink">{trip.assigned_nurse?.name || 'No nurse assigned'}</p>
                            <p className="text-[10px] text-slate-500">{trip.assigned_nurse?.department || 'Select a nurse'}</p>
                          </div>
                        </div>
                        <StatusBadge status={trip.nurse_status} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {trip.patient && (
                <div className="grid gap-4 border-t border-slate-100 p-5 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Patient</p>
                    <div className="mt-2">
                      <DataRow label="Name" value={trip.patient.name} />
                      <DataRow label="Age / gender" value={`${trip.patient.age} / ${trip.patient.gender}`} />
                      <DataRow label="Blood group" value={trip.patient.blood_group || '—'} />
                      <DataRow label="Contact" value={trip.patient.contact || '—'} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Clinical picture</p>
                    <div className="mt-2">
                      <DataRow label="Condition" value={trip.patient.condition} />
                      <DataRow label="Patient notes" value={trip.patient.notes || '—'} />
                      <DataRow label="Clinical notes" value={trip.clinical_notes || '—'} />
                      <DataRow label="Started" value={formatDateTime(trip.started_at)} />
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading
              title="Resource readiness"
              subtitle="Updates recalculate every active emergency score."
              action={<Button variant="ghost" size="sm" icon={<Pencil size={14} />} onClick={openResources}>Edit</Button>}
            />
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: 'ICU beds', icon: Bed, value: resources ? `${resources.icu_available}/${resources.icu_total}` : '—', accent: 'bg-brand-50 text-brand-700' },
                { label: 'ER bays', icon: Activity, value: resources ? `${resources.er_available}/${resources.er_total}` : '—', accent: 'bg-teal-50 text-teal-700' },
                { label: 'Ventilators', icon: Wind, value: resources ? `${resources.ventilator_available}/${resources.ventilator_total}` : '—', accent: 'bg-violet-50 text-violet-700' },
                { label: 'Blood units', icon: Droplets, value: resources?.blood_units ?? '—', accent: 'bg-rose-50 text-rose-700' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-xl border border-slate-200 p-3">
                    <div className={cn('grid h-8 w-8 place-items-center rounded-lg', item.accent)}>
                      <Icon size={15} />
                    </div>
                    <p className="mt-2 text-xl font-extrabold text-ink">{item.value}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">Last updated {formatDateTime(resources?.updated_at)}</p>
          </Card>

          <Card className="p-5">
            <SectionHeading
              title="Care team"
              subtitle="Availability is shared with incoming emergencies."
              action={<Button variant="ghost" size="sm" icon={<Plus size={14} />} onClick={() => { setError(''); setStaffOpen(true); }}>Add</Button>}
            />
            <div className="mt-3">
              <Tabs
                value={staffFilter}
                onChange={setStaffFilter}
                tabs={[
                  { value: 'all', label: 'All', count: staff.length },
                  { value: 'doctor', label: 'Doctors', count: staff.filter((item) => item.role === 'doctor').length },
                  { value: 'nurse', label: 'Nurses', count: staff.filter((item) => item.role === 'nurse').length },
                ]}
              />
            </div>
            <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {staffQuery.isLoading ? (
                <Spinner label="Loading staff" />
              ) : visibleStaff.length ? (
                visibleStaff.map((member) => (
                  <div key={member.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <div className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', member.role === 'doctor' ? 'bg-brand-50 text-brand-700' : 'bg-teal-50 text-teal-700')}>
                      {member.role === 'doctor' ? <Stethoscope size={15} /> : <HeartPulse size={15} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-ink">{member.name}</p>
                      <p className="truncate text-[10px] text-slate-500">{member.specialization || member.department}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <StatusBadge status={member.availability} />
                        {member.is_available && member.availability === 'available' && <span className="text-[9px] font-bold text-teal-600">Assignable</span>}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        disabled={member.availability === 'available' || busy === `staff-${member.id}`}
                        onClick={() => setAvailability(member, 'available')}
                        className="rounded-md bg-teal-50 px-2 py-1 text-[9px] font-extrabold uppercase text-teal-700 disabled:opacity-40"
                      >
                        On duty
                      </button>
                      <button
                        type="button"
                        disabled={member.availability === 'off_duty' || busy === `staff-${member.id}`}
                        onClick={() => setAvailability(member, 'off_duty')}
                        className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-extrabold uppercase text-slate-500 disabled:opacity-40"
                      >
                        Off duty
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState title="No staff" message="Add doctors and nurses to this hospital." />
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card className="p-5">
        <SectionHeading title="Recent hospital activity" subtitle="Latest emergency trips and handovers." />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="pb-2 pr-3">Trip</th>
                <th className="pb-2 pr-3">Ambulance</th>
                <th className="pb-2 pr-3">Severity</th>
                <th className="pb-2 pr-3">Status</th>
                <th className="pb-2 pr-3">Doctor</th>
                <th className="pb-2 pr-3">Nurse</th>
                <th className="pb-2 text-right">Started</th>
              </tr>
            </thead>
            <tbody>
              {(tripsQuery.data || []).slice(0, 10).map((item) => (
                <tr key={item.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-3 pr-3 font-bold text-ink">{item.trip_code}</td>
                  <td className="py-3 pr-3 text-slate-600">{item.ambulance.code}</td>
                  <td className="py-3 pr-3"><SeverityBadge severity={item.severity} /></td>
                  <td className="py-3 pr-3"><StatusBadge status={item.status} /></td>
                  <td className="py-3 pr-3 text-slate-600">{item.assigned_doctor?.name || '—'}</td>
                  <td className="py-3 pr-3 text-slate-600">{item.assigned_nurse?.name || '—'}</td>
                  <td className="py-3 text-right text-slate-500">{formatDateTime(item.started_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!tripsQuery.data?.length && <EmptyState title="No trips yet" message="Emergency history will appear here." />}
        </div>
      </Card>

      <Modal
        open={resourcesOpen}
        title="Update hospital resources"
        subtitle="Availability updates immediately change live readiness scores."
        onClose={() => setResourcesOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResourcesOpen(false)}>Cancel</Button>
            <Button loading={busy === 'resources'} onClick={() => (document.getElementById('resource-form') as HTMLFormElement | null)?.requestSubmit()}>Save resources</Button>
          </div>
        }
      >
        <form id="resource-form" onSubmit={saveResources} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ['icu_total', 'ICU beds total'],
              ['icu_available', 'ICU beds available'],
              ['er_total', 'ER bays total'],
              ['er_available', 'ER bays available'],
              ['ventilator_total', 'Ventilators total'],
              ['ventilator_available', 'Ventilators available'],
              ['blood_units', 'Blood units available'],
            ].map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  type="number"
                  min="0"
                  required
                  value={resForm[key as keyof HospitalResources] as number}
                  onChange={(event) => setResForm({ ...resForm, [key]: Number(event.target.value) })}
                  className={inputClass}
                />
              </Field>
            ))}
          </div>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>

      <Modal
        open={staffOpen}
        title="Add hospital staff"
        subtitle="Create a staff account with immediate access to this hospital."
        onClose={() => setStaffOpen(false)}
        maxWidth="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStaffOpen(false)}>Cancel</Button>
            <Button loading={busy === 'staff'} onClick={() => (document.getElementById('staff-form') as HTMLFormElement | null)?.requestSubmit()}>Create account</Button>
          </div>
        }
      >
        <form id="staff-form" onSubmit={saveStaff} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name">
              <input required value={staffForm.full_name} onChange={(event) => setStaffForm({ ...staffForm, full_name: event.target.value })} className={inputClass} placeholder="Dr. Meera Krishnan" />
            </Field>
            <Field label="Email">
              <input required type="email" value={staffForm.email} onChange={(event) => setStaffForm({ ...staffForm, email: event.target.value })} className={inputClass} placeholder="name@hospital.org" />
            </Field>
            <Field label="Temporary password" hint="Minimum 8 characters">
              <input required type="password" minLength={8} value={staffForm.password} onChange={(event) => setStaffForm({ ...staffForm, password: event.target.value })} className={inputClass} placeholder="Secure password" />
            </Field>
            <Field label="Role">
              <select value={staffForm.role} onChange={(event) => setStaffForm({ ...staffForm, role: event.target.value })} className={inputClass}>
                <option value="doctor">Doctor</option>
                <option value="nurse">Nurse</option>
              </select>
            </Field>
            <Field label="Department">
              <input required value={staffForm.department} onChange={(event) => setStaffForm({ ...staffForm, department: event.target.value })} className={inputClass} placeholder="Emergency Medicine" />
            </Field>
            <Field label="Specialization" hint="Optional for nurses">
              <input value={staffForm.specialization} onChange={(event) => setStaffForm({ ...staffForm, specialization: event.target.value })} className={inputClass} placeholder="Cardiology" />
            </Field>
          </div>
          <Field label="Phone">
            <input value={staffForm.phone} onChange={(event) => setStaffForm({ ...staffForm, phone: event.target.value })} className={inputClass} placeholder="+91 98765 43210" />
          </Field>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>

      <Modal
        open={assignOpen}
        title="Assign care team"
        subtitle={trip ? `Emergency ${trip.trip_code} · readiness ${trip.readiness}%` : 'Select an emergency first.'}
        onClose={() => setAssignOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button loading={busy === 'assign'} onClick={() => (document.getElementById('assign-form') as HTMLFormElement | null)?.requestSubmit()}>Assign and notify</Button>
          </div>
        }
      >
        <form id="assign-form" onSubmit={assignStaff} className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            Current doctor: <span className="font-bold text-ink">{trip?.assigned_doctor?.name || 'unassigned'}</span> · Current nurse:{' '}
            <span className="font-bold text-ink">{trip?.assigned_nurse?.name || 'unassigned'}</span>
          </div>
          <Field label="Doctor" hint="Only available doctors are listed. Leave blank to keep the current assignment.">
            <select value={assignForm.doctor_id} onChange={(event) => setAssignForm({ ...assignForm, doctor_id: event.target.value })} className={inputClass}>
              <option value="">No change</option>
              {availableDoctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>{doctor.name} — {doctor.specialization || doctor.department}</option>
              ))}
            </select>
          </Field>
          <Field label="Nurse" hint="Only available nurses are listed. Leave blank to keep the current assignment.">
            <select value={assignForm.nurse_id} onChange={(event) => setAssignForm({ ...assignForm, nurse_id: event.target.value })} className={inputClass}>
              <option value="">No change</option>
              {availableNurses.map((nurse) => (
                <option key={nurse.id} value={nurse.id}>{nurse.name} — {nurse.department}</option>
              ))}
            </select>
          </Field>
          {!availableDoctors.length && !availableNurses.length && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
              No available staff. Set a care team member on duty first.
            </p>
          )}
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>

      <Modal
        open={handoverOpen}
        title="Confirm patient handover"
        subtitle={trip ? `Complete ${trip.trip_code} and release the care team.` : 'Select an emergency first.'}
        onClose={() => setHandoverOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setHandoverOpen(false)}>Cancel</Button>
            <Button variant="success" loading={busy === 'handover'} icon={<ShieldCheck size={16} />} onClick={() => (document.getElementById('handover-form') as HTMLFormElement | null)?.requestSubmit()}>
              Confirm handover
            </Button>
          </div>
        }
      >
        <form id="handover-form" onSubmit={confirmHandover} className="space-y-4">
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
            <p className="text-xs font-bold text-teal-800">This marks the emergency complete</p>
            <p className="mt-1 text-[11px] leading-5 text-teal-700">
              The ambulance returns to available, assigned staff are released, and the driver and traffic control are notified.
            </p>
          </div>
          <Field label="Handover notes">
            <textarea rows={4} value={handoverNotes} onChange={(event) => setHandoverNotes(event.target.value)} className={inputClass} placeholder="Patient received by ER team; vitals stable; ECG reviewed." />
          </Field>
          {trip?.patient && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs">
              <p className="font-bold text-ink">{trip.patient.name}</p>
              <p className="mt-1 text-slate-500">{trip.patient.age} / {trip.patient.gender} · {titleCase(trip.severity)} · {trip.patient.condition}</p>
            </div>
          )}
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
