import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Ambulance,
  ArrowRight,
  Bed,
  CheckCircle2,
  Clock3,
  Flag,
  Gauge,
  HeartPulse,
  MapPin,
  Navigation,
  Plus,
  Route,
  Siren,
  Wind,
  Zap,
} from 'lucide-react';
import { LiveMap } from '../components/LiveMap';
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
  StatusBadge,
  cn,
  inputClass,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatTime, titleCase } from '../lib/format';
import { useAmbulances, useHospitals, useTrip, useTrips } from '../lib/queries';
import type { Ambulance as AmbulanceType, Severity, TripDetail } from '../types';

const severityOptions: Severity[] = ['low', 'moderate', 'high', 'critical'];

export function AmbulanceDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const trips = useTrips();
  const hospitals = useHospitals();
  const ambulances = useAmbulances();
  const [startOpen, setStartOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [sharingGps, setSharingGps] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const lastGpsSent = useRef(0);

  const ambulance = ambulances.data?.[0] || null;
  const activeTrip = trips.data?.find((trip) => trip.status === 'active' || trip.status === 'arrived') || null;
  const detailQuery = useTrip(activeTrip?.id);
  const trip = (detailQuery.data || activeTrip) as TripDetail | null;

  const [severity, setSeverity] = useState<Severity>('high');
  const [hospitalId, setHospitalId] = useState('');
  const [form, setForm] = useState({
    name: '',
    age: '',
    gender: 'Female',
    condition: '',
    blood_group: 'O+',
    contact: '',
    notes: '',
    clinical_notes: '',
  });
  const [vehicle, setVehicle] = useState({ vehicle_number: '', code: '', base_hospital_id: '' });

  useEffect(() => {
    if (!hospitalId && hospitals.data?.length) setHospitalId(String(hospitals.data[0].id));
  }, [hospitals.data, hospitalId]);

  useEffect(() => {
    if (!vehicle.base_hospital_id && hospitals.data?.length) {
      setVehicle((value) => ({ ...value, base_hospital_id: String(hospitals.data[0].id) }));
    }
  }, [hospitals.data, vehicle.base_hospital_id]);

  useEffect(() => {
    if (!sharingGps || !ambulance) return;
    if (!navigator.geolocation) {
      pushToast('This browser does not support live GPS.', 'error');
      setSharingGps(false);
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        if (Date.now() - lastGpsSent.current < 5000) return;
        lastGpsSent.current = Date.now();
        try {
          await api(`/ambulances/${ambulance.id}/location`, {
            method: 'PATCH',
            body: JSON.stringify({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              speed_kmph: Math.round((position.coords.speed || 0) * 3.6),
            }),
          });
          await queryClient.invalidateQueries({ queryKey: ['trips'] });
          await queryClient.invalidateQueries({ queryKey: ['trip', activeTrip?.id] });
        } catch (error) {
          pushToast(error instanceof Error ? error.message : 'Could not share GPS.', 'error');
          setSharingGps(false);
        }
      },
      () => {
        pushToast('Location permission was denied. Use simulation to move the ambulance.', 'warning');
        setSharingGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [sharingGps, ambulance, activeTrip?.id, queryClient, pushToast]);

  const invalidateAll = async () => {
    await Promise.all(
      ['trips', 'trip', 'notifications', 'traffic-alerts', 'traffic-overview', 'admin-overview', 'hospitals', 'ambulances'].map(
        (key) => queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };

  const registerAmbulance = async (event: FormEvent) => {
    event.preventDefault();
    setBusy('register');
    setError('');
    try {
      await api('/ambulances', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_number: vehicle.vehicle_number,
          code: vehicle.code || undefined,
          base_hospital_id: vehicle.base_hospital_id ? Number(vehicle.base_hospital_id) : undefined,
        }),
      });
      await invalidateAll();
      setRegisterOpen(false);
      pushToast('Ambulance registered successfully.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register ambulance');
    } finally {
      setBusy('');
    }
  };

  const startEmergency = async (event: FormEvent) => {
    event.preventDefault();
    if (!ambulance) {
      setStartOpen(false);
      setRegisterOpen(true);
      return;
    }
    setBusy('start');
    setError('');
    try {
      await api('/trips', {
        method: 'POST',
        body: JSON.stringify({
          hospital_id: Number(hospitalId),
          severity,
          clinical_notes: form.clinical_notes || undefined,
          patient: {
            name: form.name,
            age: Number(form.age),
            gender: form.gender,
            condition: form.condition,
            blood_group: form.blood_group || undefined,
            contact: form.contact || undefined,
            notes: form.notes || undefined,
          },
        }),
      });
      await invalidateAll();
      setStartOpen(false);
      pushToast('Emergency activated. AI route, traffic alerts and hospital notification are live.', 'success');
      setForm({
        name: '',
        age: '',
        gender: 'Female',
        condition: '',
        blood_group: 'O+',
        contact: '',
        notes: '',
        clinical_notes: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start emergency');
    } finally {
      setBusy('');
    }
  };

  const simulate = async () => {
    if (!trip) return;
    setBusy('simulate');
    try {
      await api(`/trips/${trip.id}/simulate`, { method: 'POST', body: JSON.stringify({ progress: 0.18 }) });
      await invalidateAll();
      pushToast('Ambulance moved. ETA and junction warnings recalculated.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update position.', 'error');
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
      pushToast('Hospital notified that the ambulance has arrived.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not confirm arrival.', 'error');
    } finally {
      setBusy('');
    }
  };

  const endEmergency = async () => {
    if (!trip) return;
    setBusy('end');
    try {
      await api(`/trips/${trip.id}/end`, { method: 'POST' });
      await invalidateAll();
      pushToast('Emergency trip closed. Ambulance is available again.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not close the trip.', 'error');
    } finally {
      setBusy('');
    }
  };

  const resources = trip?.hospital_resources || hospitals.data?.find((item) => item.id === trip?.hospital.id)?.resources || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Driver workspace</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">
            {activeTrip ? 'Emergency in progress' : 'Ready for dispatch'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.full_name} · {ambulance ? `${ambulance.code} / ${ambulance.vehicle_number}` : 'No ambulance registered'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!ambulance && (
            <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setRegisterOpen(true)}>
              Register ambulance
            </Button>
          )}
          <Button icon={<Siren size={17} />} onClick={() => setStartOpen(true)}>
            Start emergency
          </Button>
        </div>
      </div>

      {!ambulance && !ambulances.isLoading && (
        <Card className="border-amber-200 bg-amber-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700">
                <Ambulance size={20} />
              </div>
              <div>
                <p className="text-sm font-bold text-amber-900">Register your ambulance first</p>
                <p className="text-xs leading-5 text-amber-700">An emergency trip needs a linked vehicle and base hospital.</p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setRegisterOpen(true)}>
              Register now
            </Button>
          </div>
        </Card>
      )}

      {trips.isLoading ? (
        <Card>
          <Spinner label="Loading driver workspace" />
        </Card>
      ) : trip ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Trip status</p>
                <StatusBadge status={trip.status} />
              </div>
              <p className="mt-3 text-2xl font-black text-ink">{titleCase(trip.severity)}</p>
              <p className="mt-1 text-xs text-slate-500">{trip.trip_code}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">AI ETA</p>
              <p className="mt-3 text-3xl font-black text-brand-700">{trip.eta_minutes}<span className="ml-1 text-sm font-bold text-slate-400">min</span></p>
              <p className="mt-1 text-xs text-slate-500">{trip.distance_km} km remaining</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Hospital readiness</p>
              <p className="mt-3 text-3xl font-black text-teal-700">{trip.readiness}%</p>
              <p className="mt-1 text-xs text-slate-500">{trip.hospital.name}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Junctions cleared</p>
              <p className="mt-3 text-3xl font-black text-ink">{trip.clearance.cleared}/{trip.clearance.total}</p>
              <p className="mt-1 text-xs text-slate-500">Simulated priority corridor</p>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <div className="space-y-5">
              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <div>
                    <SectionHeading
                      title="Live ambulance tracking"
                      subtitle={`${trip.ambulance.code} → ${trip.hospital.name}`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={sharingGps ? 'success' : 'secondary'}
                      icon={<Navigation size={14} />}
                      onClick={() => setSharingGps((value) => !value)}
                    >
                      {sharingGps ? 'Sharing GPS' : 'Share live GPS'}
                    </Button>
                    <Button
                      size="sm"
                      variant="dark"
                      icon={<Zap size={14} />}
                      loading={busy === 'simulate'}
                      onClick={simulate}
                      disabled={trip.status !== 'active'}
                    >
                      Simulate movement
                    </Button>
                  </div>
                </div>
                <div className="p-3">
                  <LiveMap trip={trip} height="390px" />
                </div>
              </Card>

              <Card className="p-5">
                <SectionHeading
                  title="AI route comparison"
                  subtitle="Travel time is predicted with a Random Forest model using distance, traffic, severity and time of day."
                  action={
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal-700">
                      <Gauge size={12} /> {Math.round(trip.ai_confidence * 100)}% confidence
                    </span>
                  }
                />
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {trip.routes?.map((route) => (
                    <div
                      key={route.id}
                      className={cn(
                        'rounded-2xl border p-4',
                        route.is_selected ? 'border-brand-300 bg-brand-50/60 ring-2 ring-brand-100' : 'border-slate-200 bg-white',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-extrabold text-ink">{route.name}</p>
                        {route.is_selected && <StatusBadge status="selected" className="border-brand-200 bg-brand-100 text-brand-700" />}
                      </div>
                      <div className="mt-3 flex items-end gap-1">
                        <span className="text-2xl font-black text-ink">{route.eta_minutes}</span>
                        <span className="pb-0.5 text-[10px] font-bold uppercase text-slate-400">min</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-slate-500">
                        <span>{route.distance_km} km</span>
                        <span>{route.traffic_label} traffic</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn('h-full rounded-full', route.traffic_index > 0.5 ? 'bg-rose-500' : route.traffic_index > 0.3 ? 'bg-amber-500' : 'bg-teal-500')}
                          style={{ width: `${Math.max(8, route.traffic_index * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <SectionHeading title="Upcoming junctions" subtitle="Alerts are generated about 10 minutes ahead and escalated at 5 minutes." />
                <div className="mt-4 space-y-2">
                  {trip.junctions.map((junction) => (
                    <div key={junction.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
                      <div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-500">
                        <Route size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-ink">{junction.name}</p>
                        <p className="text-[11px] text-slate-500">{junction.approach || 'Signalised junction'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-extrabold text-ink">{junction.eta_minutes} min</p>
                        <StatusBadge status={junction.clearance_status} className="mt-1" />
                      </div>
                    </div>
                  ))}
                  {!trip.junctions.length && <EmptyState title="No junctions" message="No mapped junctions were found on this route." />}
                </div>
              </Card>
            </div>

            <div className="space-y-5">
              <Card className="p-5">
                <SectionHeading title="Hospital readiness" subtitle="Updated when resources or staff assignments change." />
                <div className="mt-4 flex flex-col items-center">
                  <ProgressRing value={trip.readiness} />
                  <p className="mt-3 text-center text-xs text-slate-500">{trip.hospital.name}</p>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    { icon: Bed, label: 'ICU', value: `${resources?.icu_available ?? 0}/${resources?.icu_total ?? 0}` },
                    { icon: Activity, label: 'ER', value: `${resources?.er_available ?? 0}/${resources?.er_total ?? 0}` },
                    { icon: Wind, label: 'Vents', value: `${resources?.ventilator_available ?? 0}/${resources?.ventilator_total ?? 0}` },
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

              {trip.patient && (
                <Card className="p-5">
                  <SectionHeading title="Patient handoff" subtitle="Visible only to authorized care teams." />
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-extrabold text-ink">{trip.patient.name}</p>
                      <p className="text-xs text-slate-500">{trip.patient.age} years · {trip.patient.gender} · {trip.patient.blood_group}</p>
                    </div>
                    <SeverityBadge severity={trip.patient.severity} />
                  </div>
                  <div className="mt-3">
                    <DataRow label="Condition" value={trip.patient.condition} />
                    <DataRow label="Contact" value={trip.patient.contact || '—'} />
                    <DataRow label="Clinical note" value={trip.patient.notes || '—'} />
                  </div>
                </Card>
              )}

              <Card className="p-5">
                <SectionHeading title="Care team" subtitle="Assigned by the hospital command center." />
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700"><HeartPulse size={16} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-ink">{trip.assigned_doctor?.name || 'Doctor not assigned'}</p>
                      <p className="text-[11px] text-slate-500">{trip.assigned_doctor?.specialization || 'Awaiting assignment'}</p>
                    </div>
                    <StatusBadge status={trip.doctor_status} />
                  </div>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <div className="grid h-9 w-9 place-items-center rounded-lg bg-teal-50 text-teal-700"><Activity size={16} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-ink">{trip.assigned_nurse?.name || 'Nurse not assigned'}</p>
                      <p className="text-[11px] text-slate-500">{trip.assigned_nurse?.department || 'Awaiting assignment'}</p>
                    </div>
                    <StatusBadge status={trip.nurse_status} />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="secondary" size="sm" icon={<Flag size={14} />} loading={busy === 'arrive'} onClick={markArrived} disabled={trip.status !== 'active'}>
                    Mark arrived
                  </Button>
                  <Button variant="danger" size="sm" loading={busy === 'end'} onClick={endEmergency}>
                    End emergency
                  </Button>
                </div>
              </Card>

              <Card className="p-5">
                <SectionHeading title="Trip timeline" />
                <div className="mt-3 space-y-3 text-xs">
                  <div className="flex gap-3">
                    <div className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-100 text-teal-700"><CheckCircle2 size={13} /></div>
                    <div>
                      <p className="font-bold text-slate-700">Emergency activated</p>
                      <p className="text-slate-500">{formatTime(trip.started_at)} · hospital notified</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700"><Clock3 size={13} /></div>
                    <div>
                      <p className="font-bold text-slate-700">AI route and alerts generated</p>
                      <p className="text-slate-500">{trip.junctions.length} junction checks · ETA {trip.eta_minutes} min</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500"><MapPin size={13} /></div>
                    <div>
                      <p className="font-bold text-slate-700">{trip.status === 'arrived' ? 'Arrived at hospital' : 'En route'}</p>
                      <p className="text-slate-500">
                        {trip.current_location.lat.toFixed(4)}, {trip.current_location.lng.toFixed(4)}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <Card className="relative overflow-hidden p-7">
            <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-brand-100/60 blur-2xl" />
            <div className="relative">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
                <Siren size={28} />
              </div>
              <h2 className="mt-5 text-2xl font-black tracking-tight text-ink">No active emergency</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">
                Start a trip to generate an AI route, notify the destination hospital and alert traffic control before each
                junction.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button icon={<Siren size={16} />} onClick={() => setStartOpen(true)}>Start emergency</Button>
                <Button variant="secondary" onClick={() => setRegisterOpen(true)} icon={<Ambulance size={16} />}>Manage ambulance</Button>
              </div>
              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                {[
                  { title: 'AI route', body: 'Compare three corridors and pick the fastest ETA.' },
                  { title: 'Junction alerts', body: '10-minute advance and 5-minute urgent warnings.' },
                  { title: 'Hospital sync', body: 'Live ICU, ER, ventilator and staff readiness.' },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <p className="text-xs font-extrabold text-ink">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeading title="Recent shift activity" subtitle="Your last emergency trips." />
            <div className="mt-4 space-y-2">
              {trips.data?.slice(0, 6).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink">{item.trip_code}</p>
                    <p className="text-[11px] text-slate-500">{item.hospital.name}</p>
                  </div>
                  <div className="text-right">
                    <SeverityBadge severity={item.severity} />
                    <p className="mt-1 text-[10px] text-slate-400">{formatTime(item.started_at)}</p>
                  </div>
                </div>
              ))}
              {!trips.data?.length && <EmptyState title="No trips yet" message="Your emergency history will appear here after your first dispatch." />}
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={registerOpen}
        title="Register ambulance"
        subtitle="Link this vehicle to your driver account."
        onClose={() => setRegisterOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRegisterOpen(false)}>Cancel</Button>
            <Button loading={busy === 'register'} icon={<Plus size={16} />} onClick={() => (document.getElementById('register-form') as HTMLFormElement | null)?.requestSubmit()}>
              Register
            </Button>
          </div>
        }
      >
        <form id="register-form" onSubmit={registerAmbulance} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vehicle number">
              <input required value={vehicle.vehicle_number} onChange={(event) => setVehicle({ ...vehicle, vehicle_number: event.target.value })} className={inputClass} placeholder="TN-01-EM-101" />
            </Field>
            <Field label="Call sign" hint="Optional; auto-generated if blank">
              <input value={vehicle.code} onChange={(event) => setVehicle({ ...vehicle, code: event.target.value })} className={inputClass} placeholder="AMB-101" />
            </Field>
          </div>
          <Field label="Base hospital">
            <select value={vehicle.base_hospital_id} onChange={(event) => setVehicle({ ...vehicle, base_hospital_id: event.target.value })} className={inputClass}>
              {hospitals.data?.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
            </select>
          </Field>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>

      <Modal
        open={startOpen}
        title="Start emergency trip"
        subtitle="Patient details are shared only with authorized hospital staff."
        onClose={() => setStartOpen(false)}
        maxWidth="max-w-2xl"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setStartOpen(false)}>Cancel</Button>
            <Button loading={busy === 'start'} icon={<Siren size={16} />} onClick={() => (document.getElementById('start-emergency-form') as HTMLFormElement | null)?.requestSubmit()}>
              Activate emergency
            </Button>
          </div>
        }
      >
        <form id="start-emergency-form" onSubmit={startEmergency} className="space-y-4">
          {!ambulance && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              Register an ambulance before starting a trip.
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Destination hospital">
              <select required value={hospitalId} onChange={(event) => setHospitalId(event.target.value)} className={inputClass}>
                {hospitals.data?.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
              </select>
            </Field>
            <Field label="Emergency severity">
              <div className="grid grid-cols-2 gap-2">
                {severityOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSeverity(option)}
                    className={cn(
                      'rounded-xl border px-2 py-2 text-[11px] font-bold uppercase tracking-wide transition',
                      severity === option ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50',
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Patient name">
              <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} placeholder="Patient full name" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Age">
                <input required type="number" min="0" max="130" value={form.age} onChange={(event) => setForm({ ...form, age: event.target.value })} className={inputClass} placeholder="45" />
              </Field>
              <Field label="Gender">
                <select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })} className={inputClass}>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Other</option>
                </select>
              </Field>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1.6fr_0.7fr]">
            <Field label="Condition / chief complaint">
              <input required value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value })} className={inputClass} placeholder="Severe chest pain" />
            </Field>
            <Field label="Blood group">
              <select value={form.blood_group} onChange={(event) => setForm({ ...form, blood_group: event.target.value })} className={inputClass}>
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((group) => <option key={group}>{group}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact number">
              <input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} className={inputClass} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Pre-arrival clinical notes">
              <input value={form.clinical_notes} onChange={(event) => setForm({ ...form, clinical_notes: event.target.value })} className={inputClass} placeholder="Cath lab team on standby" />
            </Field>
          </div>
          <Field label="Patient notes">
            <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} rows={3} className={inputClass} placeholder="Oxygen support started; ECG transmitted." />
          </Field>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
