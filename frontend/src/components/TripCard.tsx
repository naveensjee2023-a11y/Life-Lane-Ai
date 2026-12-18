import { Ambulance, ArrowUpRight, Clock3, MapPin, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import type { TripSummary } from '../types';
import { formatTime, titleCase } from '../lib/format';
import { cn, SeverityBadge, StatusBadge } from './ui';

export function TripCard({
  trip,
  actions,
  onClick,
  selected,
  className,
}: {
  trip: TripSummary;
  actions?: ReactNode;
  onClick?: () => void;
  selected?: boolean;
  className?: string;
}) {
  const routeDistance = trip.selected_route?.distance_km || trip.distance_km || 1;
  const progress = Math.max(0, Math.min(100, (1 - trip.distance_km / routeDistance) * 100));

  return (
    <div
      className={cn(
        'group rounded-2xl border bg-white p-4 shadow-card transition',
        selected ? 'border-brand-400 ring-4 ring-brand-100' : 'border-slate-200 hover:border-brand-200',
        onClick && 'cursor-pointer',
        className,
      )}
      onClick={onClick}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
            <Ambulance size={21} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-extrabold text-ink">{trip.trip_code}</h3>
              <SeverityBadge severity={trip.severity} />
              <StatusBadge status={trip.status} />
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin size={13} />
              {trip.hospital.name}
            </p>
            {trip.patient && (
              <p className="mt-0.5 text-xs text-slate-500">
                Patient: <span className="font-semibold text-slate-700">{trip.patient.name}</span> · {trip.patient.age}/{trip.patient.gender}
              </p>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-extrabold text-ink">{trip.eta_minutes}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">min ETA</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Ambulance</div>
          <div className="mt-0.5 text-xs font-bold text-slate-700">{trip.ambulance.code}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Readiness</div>
          <div className="mt-0.5 text-xs font-bold text-teal-700">{trip.readiness}%</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Junctions</div>
          <div className="mt-0.5 text-xs font-bold text-slate-700">
            {trip.clearance.cleared}/{trip.clearance.total}
          </div>
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock3 size={11} /> Started {formatTime(trip.started_at)}
          </span>
          <span>{trip.distance_km} km remaining</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-teal-500 transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1">
            <ShieldCheck size={11} /> Doctor {titleCase(trip.doctor_status)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1">
            Nurse {titleCase(trip.nurse_status)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {onClick && (
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-400 transition group-hover:border-brand-200 group-hover:text-brand-600">
              <ArrowUpRight size={14} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

