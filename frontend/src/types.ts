export type Role = 'admin' | 'driver' | 'traffic' | 'hospital_admin' | 'doctor' | 'nurse';
export type Severity = 'low' | 'moderate' | 'high' | 'critical';
export type TripStatus = 'active' | 'arrived' | 'completed' | 'cancelled';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  phone?: string | null;
  is_active: boolean;
  hospital_id?: number | null;
  hospital_name?: string | null;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface HospitalResources {
  icu_total: number;
  icu_available: number;
  er_total: number;
  er_available: number;
  ventilator_total: number;
  ventilator_available: number;
  blood_units: number;
  updated_at?: string;
}

export interface StaffMember {
  id: number;
  user_id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: 'doctor' | 'nurse';
  department: string;
  specialization?: string | null;
  is_available: boolean;
  availability: 'available' | 'busy' | 'off_duty';
  note?: string | null;
  updated_at?: string | null;
}

export interface Hospital {
  id: number;
  name: string;
  code: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  email: string;
  is_active: boolean;
  resources: HospitalResources | null;
  available_doctors: number;
  available_nurses: number;
  incoming_trips: number;
  staff?: StaffMember[];
}

export interface Patient {
  id: number;
  name: string;
  age: number;
  gender: string;
  condition: string;
  severity: Severity;
  blood_group?: string | null;
  contact?: string | null;
  notes?: string | null;
}

export interface RouteOption {
  id: number;
  name: string;
  distance_km: number;
  eta_minutes: number;
  traffic_index: number;
  traffic_label: string;
  polyline: [number, number][];
  is_selected: boolean;
}

export interface TripJunction {
  id: number;
  junction_id: number;
  name: string;
  code: string;
  lat: number;
  lng: number;
  approach?: string | null;
  sequence: number;
  eta_minutes: number;
  clearance_status: 'pending' | 'advance_sent' | 'urgent_sent' | 'cleared';
  cleared_at?: string | null;
}

export interface Ambulance {
  id: number;
  code: string;
  vehicle_number: string;
  status: 'available' | 'en_route' | 'at_hospital' | 'offline';
  lat: number;
  lng: number;
  driver_id?: number | null;
  driver_name?: string | null;
  base_hospital_id?: number | null;
  updated_at?: string;
}

export interface TrafficAlert {
  id: number;
  trip_id: number;
  junction_id: number;
  junction_name?: string | null;
  trip_junction_id: number;
  alert_type: 'advance' | 'urgent';
  message: string;
  eta_minutes: number;
  status: 'sent' | 'acknowledged' | 'cleared';
  created_at: string;
  acknowledged_at?: string | null;
  trip?: {
    id: number;
    trip_code: string;
    severity: Severity;
    eta_minutes: number;
    ambulance_code: string;
    hospital_name: string;
  };
}

export interface TripSummary {
  id: number;
  trip_code: string;
  status: TripStatus;
  severity: Severity;
  started_at: string;
  arrived_at?: string | null;
  completed_at?: string | null;
  eta_minutes: number;
  distance_km: number;
  ai_confidence: number;
  readiness: number;
  doctor_status: string;
  nurse_status: string;
  doctor_prep_status: string;
  nurse_prep_status: string;
  ambulance: Ambulance;
  hospital: {
    id: number;
    name: string;
    address: string;
    lat: number;
    lng: number;
  };
  selected_route: RouteOption | null;
  current_location: { lat: number; lng: number };
  junctions: TripJunction[];
  clearance: { total: number; cleared: number };
  assigned_doctor: StaffMember | null;
  assigned_nurse: StaffMember | null;
  handover: { confirmed_at: string; notes?: string | null; confirmed_by: string } | null;
  patient?: Patient;
}

export interface TripDetail extends TripSummary {
  routes: RouteOption[];
  alerts: TrafficAlert[];
  hospital_resources: HospitalResources | null;
  clinical_notes?: string | null;
  latest_gps?: { lat: number; lng: number; speed_kmph: number; recorded_at: string } | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  is_read: boolean;
  created_at: string;
  trip_id?: number | null;
  role_target?: string | null;
  hospital_id?: number | null;
}

export interface NotificationList {
  items: NotificationItem[];
  unread: number;
}

export interface TrafficOverview {
  active_trips: number;
  pending_alerts: number;
  urgent_alerts: number;
  junction_clearance_rate: number;
  junctions_monitored: number;
}

export interface AdminOverview {
  kpis: {
    total_ambulances: number;
    active_ambulances: number;
    active_trips: number;
    total_hospitals: number;
    traffic_users: number;
    total_users: number;
    avg_eta_minutes: number;
    avg_readiness: number;
    avg_response_minutes: number;
    pending_alerts: number;
    junction_clearance_rate: number;
    junctions_monitored: number;
  };
  weekly: { labels: string[]; trips: number[] };
  severity_distribution: { severity: Severity; count: number }[];
  hospitals: Hospital[];
  active_trips: TripSummary[];
  recent_trips: TripSummary[];
  ambulances: Ambulance[];
  generated_at: string;
}

export interface AuditLog {
  id: number;
  action: string;
  entity: string;
  entity_id?: number | null;
  detail?: string | null;
  created_at: string;
  user: string;
}

export interface StaffCreatePayload {
  email: string;
  full_name: string;
  password: string;
  role: 'doctor' | 'nurse';
  department: string;
  specialization?: string;
  phone?: string;
}
