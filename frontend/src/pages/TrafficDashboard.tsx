import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  Radio,
  RefreshCw,
  Route,
  ShieldCheck,
  Siren,
  TrafficCone,
} from 'lucide-react';
import { LiveMap } from '../components/LiveMap';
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
import { formatTime, relativeTime, titleCase } from '../lib/format';
import {
  useAmbulances,
  useHospitals,
  useTrafficAlerts,
  useTrafficOverview,
  useTrip,
  useTrips,
} from '../lib/queries';
import { TripCard } from '../components/TripCard';
import type { TripDetail } from '../types';

export function TrafficDashboard() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const trips = useTrips();
  const alerts = useTrafficAlerts();
  const overview = useTrafficOverview();
  const ambulances = useAmbulances();
  const hospitals = useHospitals();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState('pending');
  const [busy, setBusy] = useState('');

  const activeTrips = (trips.data || []).filter((trip) => trip.status === 'active' || trip.status === 'arrived');
  const selectedTripId = activeTrips.some((trip) => trip.id === selectedId) ? selectedId : activeTrips[0]?.id;
  const tripQuery = useTrip(selectedTripId);
  const trip = tripQuery.data as TripDetail | undefined;

  const allAlerts = alerts.data || [];
  const filteredAlerts = allAlerts.filter((alert) => {
    if (filter === 'pending') return alert.status === 'sent';
    if (filter === 'acknowledged') return alert.status === 'acknowledged';
    if (filter === 'cleared') return alert.status === 'cleared';
    return true;
  });

  const refresh = async () => {
    await Promise.all(
      ['trips', 'trip', 'traffic-alerts', 'traffic-overview', 'notifications', 'ambulances'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  };

  const updateAlert = async (alertId: number, status: 'acknowledged' | 'cleared') => {
    setBusy(`alert-${alertId}-${status}`);
    try {
      await api(`/traffic/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await refresh();
      pushToast(status === 'cleared' ? 'Junction clearance confirmed and driver notified.' : 'Alert acknowledged.', 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not update the alert.', 'error');
    } finally {
      setBusy('');
    }
  };

  const clearJunction = async (tripJunctionId: number, status: 'pending' | 'cleared') => {
    if (!trip) return;
    setBusy(`junction-${tripJunctionId}-${status}`);
    try {
      await api(`/traffic/trips/${trip.id}/junctions/${tripJunctionId}/clearance`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await refresh();
      pushToast(
        status === 'cleared' ? 'Junction marked clear. Signal priority is simulated.' : 'Junction reset to pending.',
        status === 'cleared' ? 'success' : 'info',
      );
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not update junction.', 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Traffic control</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink sm:text-3xl">Priority corridor control</h1>
          <p className="mt-1 text-sm text-slate-500">Coordinate simulated signal clearance for incoming emergency ambulances.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-700">
            <Radio size={12} /> Simulation mode
          </span>
          <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={refresh}>Refresh</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active emergencies" value={overview.data?.active_trips ?? activeTrips.length} hint="Live corridors" icon={<Siren size={20} />} accent="rose" />
        <StatCard label="Pending alerts" value={overview.data?.pending_alerts ?? allAlerts.filter((item) => item.status === 'sent').length} hint="Awaiting acknowledgement" icon={<Clock3 size={20} />} accent="amber" />
        <StatCard label="Urgent warnings" value={overview.data?.urgent_alerts ?? allAlerts.filter((item) => item.status === 'sent' && item.alert_type === 'urgent').length} hint="Within 5 minutes" icon={<AlertTriangle size={20} />} accent="rose" />
        <StatCard label="Clearance rate" value={`${overview.data?.junction_clearance_rate ?? 0}%`} hint={`${overview.data?.junctions_monitored ?? 0} junctions monitored`} icon={<ShieldCheck size={20} />} accent="teal" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <SectionHeading
                title="Corridor map"
                subtitle={trip ? `${trip.ambulance.code} → ${trip.hospital.name}` : 'Select an active emergency'}
              />
              {trip && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-slate-500">ETA</span>
                  <span className="rounded-lg bg-rose-50 px-2 py-1 text-sm font-extrabold text-rose-700">{trip.eta_minutes} min</span>
                </div>
              )}
            </div>
            <div className="p-3">
              {trip ? (
                <LiveMap trip={trip} ambulances={ambulances.data} height="360px" />
              ) : (
                <div className="grid h-[360px] place-items-center rounded-2xl bg-slate-50">
                  <EmptyState title="No active corridor" message="An emergency route will appear here when a driver starts a trip." />
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading
              title="Junction clearance"
              subtitle={trip ? `Sequence for ${trip.trip_code}` : 'Select an emergency to inspect junction sequence.'}
            />
            <div className="mt-4 space-y-2">
              {trip?.junctions.map((junction) => (
                <div key={junction.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3.5">
                  <div
                    className={cn(
                      'grid h-9 w-9 place-items-center rounded-lg',
                      junction.clearance_status === 'cleared'
                        ? 'bg-teal-50 text-teal-700'
                        : junction.clearance_status === 'urgent_sent'
                          ? 'bg-rose-50 text-rose-700'
                          : junction.clearance_status === 'advance_sent'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    <TrafficCone size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-ink">{junction.name}</p>
                    <p className="text-[11px] text-slate-500">{junction.approach || junction.code} · ETA {junction.eta_minutes} min</p>
                  </div>
                  <StatusBadge status={junction.clearance_status} />
                  <div className="flex gap-1.5">
                    {junction.clearance_status !== 'cleared' ? (
                      <Button
                        size="sm"
                        variant="success"
                        loading={busy === `junction-${junction.id}-cleared`}
                        onClick={() => clearJunction(junction.id, 'cleared')}
                      >
                        Clear
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy === `junction-${junction.id}-pending`}
                        onClick={() => clearJunction(junction.id, 'pending')}
                      >
                        Reopen
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {!trip?.junctions.length && (
                <EmptyState title="No junction plan" message="Junction checks are added automatically when a new emergency starts." />
              )}
            </div>
          </Card>
        </div>

        <Card className="flex min-h-[560px] flex-col p-5">
          <SectionHeading
            title="Alert queue"
            subtitle="Acknowledge warnings and confirm simulated signal priority."
            action={<StatusBadge status={`${allAlerts.filter((item) => item.status === 'sent').length} pending`} />}
          />
          <div className="mt-3">
            <Tabs
              value={filter}
              onChange={setFilter}
              tabs={[
                { value: 'pending', label: 'Pending', count: allAlerts.filter((item) => item.status === 'sent').length },
                { value: 'acknowledged', label: 'Acknowledged', count: allAlerts.filter((item) => item.status === 'acknowledged').length },
                { value: 'cleared', label: 'Cleared', count: allAlerts.filter((item) => item.status === 'cleared').length },
                { value: 'all', label: 'All' },
              ]}
            />
          </div>
          <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
            {alerts.isLoading ? (
              <Spinner label="Loading traffic alerts" />
            ) : filteredAlerts.length ? (
              filteredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={cn(
                    'rounded-2xl border p-3.5',
                    alert.status === 'sent' && alert.alert_type === 'urgent'
                      ? 'border-rose-200 bg-rose-50/50'
                      : alert.status === 'sent'
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-slate-200',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'grid h-7 w-7 place-items-center rounded-lg',
                          alert.alert_type === 'urgent' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700',
                        )}
                      >
                        <TrafficCone size={14} />
                      </span>
                      <div>
                        <p className="text-xs font-extrabold text-ink">{alert.junction_name || 'Junction'}</p>
                        <p className="text-[10px] font-semibold text-slate-500">{alert.trip?.trip_code || `Trip #${alert.trip_id}`}</p>
                      </div>
                    </div>
                    <StatusBadge status={alert.alert_type === 'urgent' ? 'urgent_sent' : 'advance_sent'} />
                  </div>
                  <p className="mt-2 text-[11px] leading-5 text-slate-600">{alert.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-400">
                    <span>{alert.eta_minutes} min away</span>
                    <span>·</span>
                    <span>{relativeTime(alert.created_at)}</span>
                    {alert.trip && <span>· {alert.trip.ambulance_code} → {alert.trip.hospital_name}</span>}
                  </div>
                  {alert.status === 'sent' && (
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        loading={busy === `alert-${alert.id}-acknowledged`}
                        onClick={() => updateAlert(alert.id, 'acknowledged')}
                      >
                        Acknowledge
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        className="flex-1"
                        loading={busy === `alert-${alert.id}-cleared`}
                        onClick={() => updateAlert(alert.id, 'cleared')}
                      >
                        Clear junction
                      </Button>
                    </div>
                  )}
                  {alert.status === 'acknowledged' && (
                    <Button
                      size="sm"
                      variant="success"
                      className="mt-3 w-full"
                      loading={busy === `alert-${alert.id}-cleared`}
                      onClick={() => updateAlert(alert.id, 'cleared')}
                    >
                      Confirm clearance
                    </Button>
                  )}
                  {alert.status === 'cleared' && (
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-teal-700">
                      <CheckCircle2 size={13} /> Clearance completed
                    </p>
                  )}
                </div>
              ))
            ) : (
              <EmptyState
                icon={<CheckCircle2 size={26} />}
                title="Queue clear"
                message="There are no alerts in this view. New junction warnings arrive as ambulances move."
              />
            )}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeading title="Active emergency corridors" subtitle="Select a trip to inspect its map and junction controls." />
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {activeTrips.map((active) => (
            <TripCard
              key={active.id}
              trip={active}
              selected={active.id === selectedTripId}
              onClick={() => setSelectedId(active.id)}
              actions={<span className="text-[10px] font-bold text-brand-700">{active.junctions.length} junctions</span>}
            />
          ))}
          {!activeTrips.length && (
            <div className="md:col-span-2 xl:col-span-3">
              <EmptyState title="No active emergencies" message="The city has no priority corridors open right now." />
            </div>
          )}
        </div>
      </Card>

      <Card className="p-4">
        <p className="text-[11px] leading-5 text-slate-500">
          <span className="font-bold text-slate-700">Important:</span> The clearance controls on this page are a software simulation
          and do not operate real traffic signals. Live signal control requires integration approval and infrastructure access from
          the traffic authority.
        </p>
      </Card>
    </div>
  );
}
