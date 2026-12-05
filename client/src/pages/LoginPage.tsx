import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarRange, ClipboardCheck, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input, Label, PasswordInput } from '@/components/ui/Input';

const DEMO_ACCOUNTS = [
  {
    label: 'School Admin',
    detail: 'Full access · Schedule Canvas · Compliance · Exports',
    email: 'admin@oakridge.edu',
    pass: 'Admin@123',
    badge: 'Admin',
  },
  {
    label: 'Rohan Sharma (Class Teacher)',
    detail: 'Grade 1-A Class Teacher · Attendance & Profile',
    email: 'rohan.sharma@oakridge.edu',
    pass: 'Teacher@123',
    badge: 'Class Teacher',
  },
  {
    label: 'Vikram Joshi (Subject Teacher)',
    detail: 'Computer Science · Teaching Schedule & Profile',
    email: 'vikram.joshi@oakridge.edu',
    pass: 'Teacher@123',
    badge: 'Subject Only',
  },
  {
    label: 'Aarav Patel (Student)',
    detail: 'Grade 1-A · Routine, Class Teacher, Attendance & Profile',
    email: 'OAK-GRADE1A-01',
    pass: 'Student@123',
    badge: 'Student',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@oakridge.edu');
  const [password, setPassword] = useState('Admin@123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Signed in as ${user.fullName}`);
      const target =
        user.role === 'admin'
          ? '/overview'
          : user.role === 'student'
          ? '/student-dashboard'
          : '/my-schedule';
      navigate(target, { replace: true });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in. Check your credentials.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ground grid lg:grid-cols-12">
      {/* Left: Focused Sign-In Sheet */}
      <div className="lg:col-span-5 flex flex-col justify-center bg-surface border-b lg:border-b-0 lg:border-r border-line px-6 py-10 sm:px-12 lg:px-14">
        <div className="w-full max-w-sm mx-auto">
          <div className="flex items-center gap-2.5 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cobalt text-white font-display text-base font-bold">
              S
            </div>
            <span className="font-display text-lg font-semibold text-ink">School Studio</span>
          </div>

          <h1 className="font-display text-2xl font-semibold text-ink">
            Sign in to your workspace
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Admin, faculty, and student portal. Sign in with your email or ID.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <Label htmlFor="login-email">Email or login ID (Admin / Teacher / Student)</Label>
              <Input
                id="login-email"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@oakridge.edu or OAK-GRADE1A-01"
                required
              />
            </div>

            <div>
              <Label htmlFor="login-password">Password</Label>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-err-border bg-err-soft px-3.5 py-2.5 text-xs font-medium text-err"
              >
                {error}
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full h-10">
              <Lock className="h-4 w-4" />
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          {/* Demo Role Switcher */}
          <div className="mt-8 pt-6 border-t border-line">
            <p className="text-xs font-medium text-ink-secondary mb-3">
              Demo accounts (click to autofill)
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError(null);
                  }}
                  className="w-full rounded-lg border border-line bg-ground px-3 py-2.5 text-left transition-colors hover:border-cobalt/50 hover:bg-cobalt-soft/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{acc.label}</span>
                    <span className="text-[11px] font-medium text-cobalt">{acc.badge}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{acc.detail}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Architectural Timetable Specimen Preview */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="max-w-xl mx-auto w-full">
          <h2 className="font-display text-3xl font-semibold text-ink leading-tight">
            Conflict-free timetables and Class Teacher attendance governance.
          </h2>
          <p className="mt-3 text-sm text-ink-secondary leading-relaxed max-w-[60ch]">
            Drag teachers onto any weekly slot with real-time cross-class conflict checks, enforce
            single Class Teacher attendance ownership, and export clean CSV or PDF registers in one
            click.
          </p>

          {/* Miniature Drafting Grid Preview */}
          <div className="mt-8 rounded-xl border border-line bg-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-ground px-4 py-2.5">
              <span className="text-xs font-semibold text-ink">Grade 2-A Weekly Canvas</span>
              <span className="text-xs text-ink-muted tabular">Mon – Fri · 09:00–12:00</span>
            </div>
            <div className="grid grid-cols-4 divide-x divide-line text-xs">
              <div className="bg-ground/60 p-2.5 font-medium text-ink-muted">Time</div>
              <div className="p-2.5 font-medium text-ink">Mon</div>
              <div className="p-2.5 font-medium text-ink">Tue</div>
              <div className="p-2.5 font-medium text-ink">Wed</div>
            </div>
            <div className="grid grid-cols-4 divide-x divide-line border-t border-line text-xs">
              <div className="bg-ground/60 p-2.5 text-ink-muted tabular">09:00–10:00</div>
              <div className="p-1.5">
                <div className="rounded-lg border border-err-border conflict-hatch p-2">
                  <p className="font-semibold text-err text-[11px]">Conflict blocked</p>
                  <p className="text-[10px] text-[#9F1239]">R. Sharma in Grade 1-A</p>
                </div>
              </div>
              <div className="p-1.5">
                <div className="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] p-2">
                  <p className="font-semibold text-[#4C1D95] text-[11px]">English</p>
                  <p className="text-[10px] text-[#6D28D9]">Priya Nair</p>
                </div>
              </div>
              <div className="p-1.5">
                <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] p-2">
                  <p className="font-semibold text-[#115E59] text-[11px]">Science</p>
                  <p className="text-[10px] text-[#0F766E]">Amit Verma</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 divide-x divide-line border-t border-line text-xs">
              <div className="bg-ground/60 p-2.5 text-ink-muted tabular">10:00–11:00</div>
              <div className="p-1.5">
                <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-2">
                  <p className="font-semibold text-[#1E3A8A] text-[11px]">Mathematics</p>
                  <p className="text-[10px] text-[#1D4ED8]">Rohan Sharma</p>
                </div>
              </div>
              <div className="p-1.5">
                <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-2">
                  <p className="font-semibold text-[#14532D] text-[11px]">Computer Sci</p>
                  <p className="text-[10px] text-[#15803D]">Vikram Joshi</p>
                </div>
              </div>
              <div className="p-1.5">
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2">
                  <p className="font-semibold text-[#78350F] text-[11px]">Social Studies</p>
                  <p className="text-[10px] text-[#B45309]">Neha Kapoor</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 grid sm:grid-cols-3 gap-4 text-xs text-ink-secondary">
            <div className="flex items-start gap-2">
              <CalendarRange className="h-4 w-4 text-cobalt shrink-0 mt-0.5" />
              <span>Zero cross-class teacher overlap enforced on canvas and server.</span>
            </div>
            <div className="flex items-start gap-2">
              <ClipboardCheck className="h-4 w-4 text-ok shrink-0 mt-0.5" />
              <span>Only the assigned Class Teacher can mark class attendance.</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-ink shrink-0 mt-0.5" />
              <span>Instant teacher block, deactivate, and password controls.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
