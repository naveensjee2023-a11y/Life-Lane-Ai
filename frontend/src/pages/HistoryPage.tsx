import { useState } from 'react';
import { Clock3, Download, Eye, Search, Siren, CheckCircle2, Activity } from 'lucide-react';
import {
  Button,
  Card,
  DataRow,
  EmptyState,
  Field,
  Modal,
  SectionHeading,
  SeverityBadge,
  Spinner,
  StatCard,
  StatusBadge,
  Tabs,
  cn,
  inputClass,
} from '../components/ui';
import { formatDateTime, titleCase } from '../lib/format';
import { useTrip, useTrips } from '../lib/queries';
import type { TripDetail, TripStatus } from '../types';

export function HistoryPage() {
  const tripsQuery = useTrips();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const tripQuery = useTrip(selectedId);
  const trip = tripQuery.data as TripDetail | undefined;

  const trips = tripsQuery.data || [];
  const filtered = trips.filter((trip) => {
    if (statusFilter !== 'all' && trip.status !== statusFilter) return false;
    if (severity && trip.severity !== severity) return false;
    if (search) {
      const haystack = `${trip.trip_code} ${trip.hospital.name} ${trip.ambulance.code} ${trip.patient?.name || ''}`.toLowerCase();
      if (!haystack.includes(search.toLowerCase())) return false;
    }
    return true;
  });

  const completed = trips.filter((trip) => trip.status === 'completed').length;
  const active = trips.filter((trip) => trip.status === 'active' || trip.status === 'arrived').length;
  const avgEta = trips.length ? Math.round(trips.reduce((sum, trip) => sum + trip.eta_minutes, 0) / trips.length) : 0;

  const exportCsv = () => {
    const header = ['Trip code', 'Status', 'Severity', 'Ambulance', 'Hospital', 'Patient', 'ETA minutes', 'Distance km', 'Readiness', 'Started', 'Completed'];
    const lines = filtered.map((item) => [
      item.trip_code,
      item.status,
      item.severity,
      item.ambulance.code,
      item.hospital.name,
      item.patient?.name || '',
      item.eta_minutes,
      item.distance_km,
      item.readiness,
      item.started_at,
      item.completed_at || '',
    ]);
    const csv = [header, ...lines]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lifelane-trips-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Records</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">Emergency history</h1>
          <p className="mt-1 text-sm text-slate-500">Review trips, outcomes, response times and handover notes visible to your role.</p>
        </div>
        <Button variant="secondary" icon={<Download size={16} />} onClick={exportCsv} disabled={!filtered.length}>Export CSV</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Trips loaded" value={trips.length} hint="Most recent records" icon={<Activity size={20} />} accent="brand" />
        <StatCard label="Active now" value={active} hint="Open emergencies" icon={<Siren size={20} />} accent="rose" />
        <StatCard label="Completed" value={completed} hint="Closed with handover" icon={<CheckCircle2 size={20} />} accent="teal" />
        <StatCard label="Average ETA" value={`${avgEta} min`} hint="Across loaded trips" icon={<Clock3 size={20} />} accent="amber" />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading title="Trip records" subtitle="Select a row to inspect the full emergency timeline." />
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search trip, hospital, patient"
                className={cn(inputClass, 'h-10 w-64 pl-9')}
              />
            </div>
            <select value={severity} onChange={(event) => setSeverity(event.target.value)} className={cn(inputClass, 'h-10 w-40')}>
              <option value="">All severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="moderate">Moderate</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <Tabs
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { value: 'all', label: 'All', count: trips.length },
              { value: 'active', label: 'Active', count: trips.filter((item) => item.status === 'active').length },
              { value: 'arrived', label: 'Arrived', count: trips.filter((item) => item.status === 'arrived').length },
              { value: 'completed', label: 'Completed', count: completed },
            ]}
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          {tripsQuery.isLoading ? (
            <Spinner label="Loading emergency history" />
          ) : filtered.length ? (
            <table className="w-full min-w-[840px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="pb-2 pr-3">Trip</th>
                  <th className="pb-2 pr-3">Ambulance</th>
                  <th className="pb-2 pr-3">Hospital</th>
                  <th className="pb-2 pr-3">Severity</th>
                  <th className="pb-2 pr-3">Status</th>
                  <th className="pb-2 pr-3">ETA</th>
                  <th className="pb-2 pr-3">Readiness</th>
                  <th className="pb-2 pr-3">Started</th>
                  <th className="pb-2 text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className="cursor-pointer border-b border-slate-100 transition last:border-0 hover:bg-slate-50"
                  >
                    <td className="py-3 pr-3">
                      <p className="font-bold text-ink">{item.trip_code}</p>
                      {item.patient && <p className="text-[10px] text-slate-500">{item.patient.name}</p>}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{item.ambulance.code}</td>
                    <td className="py-3 pr-3 text-slate-600">{item.hospital.name}</td>
                    <td className="py-3 pr-3"><SeverityBadge severity={item.severity} /></td>
                    <td className="py-3 pr-3"><StatusBadge status={item.status} /></td>
                    <td className="py-3 pr-3 font-semibold text-slate-700">{item.eta_minutes} min</td>
                    <td className="py-3 pr-3 font-semibold text-teal-700">{item.readiness}%</td>
                    <td className="py-3 pr-3 text-slate-500">{formatDateTime(item.started_at)}</td>
                    <td className="py-3 text-right">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-500">
                        <Eye size={12} /> View
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState title="No matching trips" message="Try a different status, severity or search term." />
          )}
        </div>
      </Card>

      <Modal
        open={Boolean(selectedId)}
        title={trip?.trip_code || 'Emergency details'}
        subtitle={trip ? `${trip.ambulance.code} → ${trip.hospital.name}` : 'Loading emergency record...'}
        maxWidth="max-w-3xl"
        onClose={() => setSelectedId(null)}
        footer={<div className="flex justify-end"><Button variant="secondary" onClick={() => setSelectedId(null)}>Close</Button></div>}
      >
        {tripQuery.isLoading || !trip ? (
          <Spinner label="Loading emergency record" />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={trip.severity} />
              <StatusBadge status={trip.status} />
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                {titleCase(trip.status)} · {trip.junctions.length} junctions
              </span>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Emergency</p>
                <div className="mt-2">
                  <DataRow label="Trip code" value={trip.trip_code} />
                  <DataRow label="Hospital" value={trip.hospital.name} />
                  <DataRow label="Ambulance" value={trip.ambulance.code} />
                  <DataRow label="Started" value={formatDateTime(trip.started_at)} />
                  <DataRow label="Arrived" value={formatDateTime(trip.arrived_at)} />
                  <DataRow label="Completed" value={formatDateTime(trip.completed_at)} />
                  <DataRow label="Final ETA" value={`${trip.eta_minutes} min`} />
                  <DataRow label="AI confidence" value={`${Math.round(trip.ai_confidence * 100)}%`} />
                </div>
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Patient & team</p>
                <div className="mt-2">
                  <DataRow label="Patient" value={trip.patient?.name || 'Restricted'} />
                  <DataRow label="Age / gender" value={trip.patient ? `${trip.patient.age} / ${trip.patient.gender}` : '—'} />
                  <DataRow label="Condition" value={trip.patient?.condition || '—'} />
                  <DataRow label="Blood group" value={trip.patient?.blood_group || '—'} />
                  <DataRow label="Doctor" value={trip.assigned_doctor?.name || '—'} />
                  <DataRow label="Nurse" value={trip.assigned_nurse?.name || '—'} />
                  <DataRow label="Readiness" value={`${trip.readiness}%`} />
                  <DataRow label="Clearance" value={`${trip.clearance.cleared}/${trip.clearance.total}`} />
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Route and junctions</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3">
                  <p className="text-xs font-bold text-brand-800">{trip.selected_route?.name || 'Selected route'}</p>
                  <p className="mt-1 text-[11px] text-brand-700">
                    {trip.selected_route?.distance_km || trip.distance_km} km · {trip.eta_minutes} min · {trip.selected_route?.traffic_label || 'Traffic data'} traffic
                  </p>
                </div>
                {trip.junctions.map((junction) => (
                  <div key={junction.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">{junction.name}</p>
                      <p className="text-[10px] text-slate-500">Sequence {junction.sequence} · {junction.eta_minutes} min</p>
                    </div>
                    <StatusBadge status={junction.clearance_status} />
                  </div>
                ))}
              </div>
            </div>

            {(trip.clinical_notes || trip.patient?.notes) && (
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Notes</p>
                <div className="mt-2 space-y-2">
                  {trip.clinical_notes && (
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Clinical note</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{trip.clinical_notes}</p>
                    </div>
                  )}
                  {trip.patient?.notes && (
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Patient note</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{trip.patient.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {trip.handover && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5">
                <p className="text-xs font-bold text-teal-800">Handover confirmed by {trip.handover.confirmed_by}</p>
                <p className="mt-1 text-[11px] text-teal-700">{formatDateTime(trip.handover.confirmed_at)}</p>
                {trip.handover.notes && <p className="mt-2 text-xs leading-5 text-teal-700">{trip.handover.notes}</p>}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
