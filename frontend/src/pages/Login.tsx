import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  Mail,
  RadioTower,
  ShieldCheck,
  Siren,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { roleHome } from '../lib/api';
import { cn, inputClass } from '../components/ui';
import type { Role } from '../types';

const demoRoles: { role: Role; label: string; email: string; icon: typeof Siren; accent: string }[] = [
  { role: 'driver', label: 'Ambulance driver', email: 'driver@lifelane.ai', icon: Ambulance, accent: 'bg-rose-500' },
  { role: 'traffic', label: 'Traffic police', email: 'traffic@lifelane.ai', icon: RadioTower, accent: 'bg-amber-500' },
  { role: 'hospital_admin', label: 'Hospital admin', email: 'hospital@lifelane.ai', icon: Building2, accent: 'bg-brand-500' },
  { role: 'doctor', label: 'Doctor', email: 'doctor@lifelane.ai', icon: Stethoscope, accent: 'bg-teal-500' },
  { role: 'nurse', label: 'Nurse', email: 'nurse@lifelane.ai', icon: HeartPulse, accent: 'bg-violet-500' },
  { role: 'admin', label: 'System admin', email: 'admin@lifelane.ai', icon: ShieldCheck, accent: 'bg-slate-600' },
];

export function Login() {
  const { user, checking, login } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('driver@lifelane.ai');
  const [password, setPassword] = useState('Demo@123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role>('driver');

  if (!checking && user) return <Navigate to={roleHome(user.role)} replace />;

  const chooseRole = (role: Role, roleEmail: string) => {
    setSelectedRole(role);
    setEmail(roleEmail);
    setPassword('Demo@123');
    setError('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const authenticated = await login(email, password);
      pushToast(`Welcome back, ${authenticated.full_name.split(' ')[0]}.`, 'success');
      navigate(roleHome(authenticated.role), { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in';
      setError(message);
      pushToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] lg:grid lg:grid-cols-[1.08fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink px-10 py-10 text-white lg:flex lg:flex-col xl:px-16">
        <div className="absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-teal-300 ring-1 ring-white/15">
            <Activity size={24} />
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight">LifeLane AI</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Smart emergency coordination</p>
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-teal-300/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-300" /> Connected emergency network
          </span>
          <h1 className="mt-6 text-5xl font-black leading-[1.06] tracking-[-0.04em] xl:text-6xl">
            Clear the corridor.
            <br />
            <span className="text-teal-300">Prepare the hospital.</span>
            <br />
            Save the patient.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-300">
            One shared command layer for ambulance crews, traffic control, hospitals, doctors and nurses, with AI ETA
            prediction and live junction coordination.
          </p>

          <div className="mt-9 grid grid-cols-3 gap-3">
            {[
              { value: '5–10m', label: 'Advance junction alerts' },
              { value: '6', label: 'Connected role desks' },
              { value: 'Live', label: 'GPS + readiness sync' },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                <p className="text-xl font-extrabold text-white">{item.value}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase leading-4 tracking-wide text-slate-400">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-start gap-3">
            <Siren className="mt-0.5 shrink-0 text-amber-300" size={18} />
            <p className="text-[11px] leading-5 text-slate-400">
              <span className="font-bold text-slate-200">Simulation notice:</span> signal priority is coordinated digitally in
              this prototype. Physical signal control requires authorized traffic department infrastructure and approval.
            </p>
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[520px]">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-ink text-teal-300">
              <Activity size={23} />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-ink">LifeLane AI</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Emergency coordination</p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-700">
              <CheckCircle2 size={16} />
              Role-based secure access
            </div>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-ink">Sign in to command</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Select a demo role, then sign in to enter its live workspace.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {demoRoles.map((item) => {
                const Icon = item.icon;
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => chooseRole(item.role, item.email)}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition',
                      active
                        ? 'border-brand-300 bg-brand-50 ring-2 ring-brand-100'
                        : 'border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50',
                    )}
                  >
                    <span className={cn('grid h-8 w-8 place-items-center rounded-lg text-white', item.accent)}>
                      <Icon size={15} />
                    </span>
                    <span className="text-[11px] font-bold leading-4 text-slate-700">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">Email</span>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    className={cn(inputClass, 'pl-10')}
                    placeholder="you@lifelane.ai"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">Password</span>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className={cn(inputClass, 'pl-10 pr-11')}
                    placeholder="Demo@123"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-bold text-white transition hover:bg-slate-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Enter emergency workspace'}
                {!loading && <ArrowRight size={17} />}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3 text-[11px]">
              <span className="font-semibold text-slate-500">Demo password</span>
              <code className="rounded-md bg-white px-2 py-1 font-bold text-slate-700 ring-1 ring-slate-200">Demo@123</code>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] leading-5 text-slate-400">
            Academic full-stack prototype · JWT authentication · role-based access · PostgreSQL-ready schema
          </p>
        </div>
      </section>
    </div>
  );
}
