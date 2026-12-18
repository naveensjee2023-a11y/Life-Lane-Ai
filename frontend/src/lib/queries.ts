import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type {
  AdminOverview,
  Ambulance,
  AuditLog,
  Hospital,
  NotificationList,
  StaffMember,
  TrafficAlert,
  TrafficOverview,
  TripDetail,
  TripSummary,
  User,
} from '../types';

const live = { refetchInterval: 15000, refetchOnWindowFocus: true };

export function useTrips(status?: string) {
  return useQuery({
    queryKey: ['trips', status || 'all'],
    queryFn: () => api<TripSummary[]>(`/trips${status ? `?status=${status}` : ''}`),
    ...live,
  });
}

export function useTrip(tripId?: number | null) {
  return useQuery({
    queryKey: ['trip', tripId],
    queryFn: () => api<TripDetail>(`/trips/${tripId}`),
    enabled: Boolean(tripId),
    refetchInterval: 8000,
  });
}

export function useHospitals() {
  return useQuery({
    queryKey: ['hospitals'],
    queryFn: () => api<Hospital[]>('/hospitals'),
    staleTime: 15000,
  });
}

export function useHospital(hospitalId?: number | null) {
  return useQuery({
    queryKey: ['hospital', hospitalId],
    queryFn: () => api<Hospital>(`/hospitals/${hospitalId}`),
    enabled: Boolean(hospitalId),
  });
}

export function useStaff(hospitalId?: number | null) {
  return useQuery({
    queryKey: ['staff', hospitalId],
    queryFn: () => api<StaffMember[]>(`/hospitals/${hospitalId}/staff`),
    enabled: Boolean(hospitalId),
    ...live,
  });
}

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<NotificationList>('/notifications?limit=60'),
    enabled,
    refetchInterval: 20000,
  });
}

export function useTrafficAlerts() {
  return useQuery({
    queryKey: ['traffic-alerts'],
    queryFn: () => api<TrafficAlert[]>('/traffic/alerts'),
    ...live,
  });
}

export function useTrafficOverview() {
  return useQuery({
    queryKey: ['traffic-overview'],
    queryFn: () => api<TrafficOverview>('/traffic/overview'),
    ...live,
  });
}

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api<AdminOverview>('/admin/overview'),
    ...live,
  });
}

export function useAdminUsers(search = '', role = '') {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (role) params.set('role', role);
  return useQuery({
    queryKey: ['admin-users', search, role],
    queryFn: () => api<User[]>(`/admin/users${params.size ? `?${params}` : ''}`),
  });
}

export function useAuditLogs() {
  return useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => api<AuditLog[]>('/admin/audit-logs?limit=80'),
  });
}

export function useAmbulances() {
  return useQuery({
    queryKey: ['ambulances'],
    queryFn: () => api<Ambulance[]>('/ambulances'),
    ...live,
  });
}
