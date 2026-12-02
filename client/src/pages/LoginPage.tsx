import React, { useState } from 'react';
import { Phone, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageToggle } from '../components/LanguageToggle';
import { useApp } from '../context/AppContext';
import { ApiError, OfflineError } from '../services/api';
import type { Language } from '../types/domain';

interface DemoAccount {
  id: string;
  nameKey: string;
  roleKey: string;
  phone: string;
  password: string;
  badgeText: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'sunita',
    nameKey: 'auth.demoSunita',
    roleKey: 'auth.demoSunitaRole',
    phone: '9876543210',
    password: 'Teacher@123',
    badgeText: 'HI',
  },
  {
    id: 'rajesh',
    nameKey: 'auth.demoRajesh',
    roleKey: 'auth.demoRajeshRole',
    phone: '9876543211',
    password: 'Teacher@123',
    badgeText: 'EN',
  },
  {
    id: 'mahendra',
    nameKey: 'auth.demoMahendra',
    roleKey: 'auth.demoMahendraRole',
    phone: '9876543200',
    password: 'Headmaster@123',
    badgeText: 'HM',
  },
  {
    id: 'anjali',
    nameKey: 'auth.demoAnjali',
    roleKey: 'auth.demoAnjaliRole',
    phone: '9876543299',
    password: 'Admin@123',
    badgeText: 'ADM',
  },
];

const REGISTER_PREVIEW_ROWS = [
  { roll: '01', nameHi: 'आरव पटेल', nameEn: 'Aarav Patel', status: 'present' },
  { roll: '02', nameHi: 'काव्या कुमारी', nameEn: 'Kavya Kumari', status: 'present' },
  { roll: '03', nameHi: 'प्रिया मौर्य', nameEn: 'Priya Maurya', status: 'absent' },
  { roll: '04', nameHi: 'अंशुल वर्मा', nameEn: 'Anshul Verma', status: 'late' },
] as const;

export function LoginPage() {
  const { t } = useTranslation();
  const { loginWithCredentials, registerAccount, language, effectiveOnline } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('9876543210');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'teacher' | 'headmaster'>('teacher');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithCredentials(phone, password);
      } else {
        await registerAccount({
          name: name.trim(),
          phone: phone.trim(),
          password,
          role,
          preferredLanguage: language as Language,
        });
      }
    } catch (err) {
      if (err instanceof OfflineError) {
        setErrorMessage(t('auth.networkError'));
      } else if (err instanceof ApiError) {
        setErrorMessage(
          err.status === 401 ? t('auth.invalidCredentials') : err.message
        );
      } else {
        setErrorMessage(t('common.errorGeneric'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (account: DemoAccount) => {
    setMode('login');
    setPhone(account.phone);
    setPassword(account.password);
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await loginWithCredentials(account.phone, account.password);
    } catch (err) {
      if (err instanceof OfflineError) {
        setErrorMessage(t('auth.networkError'));
      } else if (err instanceof ApiError) {
        setErrorMessage(
          err.status === 401 ? t('auth.invalidCredentials') : err.message
        );
      } else {
        setErrorMessage(t('common.errorGeneric'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-chalk text-ink grid grid-cols-1 lg:grid-cols-12">
      {/* Left: Calm Product World + Ruled Register Preview */}
      <section className="lg:col-span-6 bg-paper border-b lg:border-b-0 lg:border-r border-stoneRule px-6 py-8 sm:px-10 lg:px-14 lg:py-12 flex flex-col justify-between gap-8">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-lg bg-blackboard text-paper font-mono text-xs font-medium flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              GS
            </span>
            <div>
              <div className="font-semibold text-base text-ink leading-tight">
                {t('app.name')}
              </div>
              <div className="text-xs text-mutedStone hi-leading">{t('app.subtitle')}</div>
            </div>
          </div>
          <div className="lg:hidden">
            <LanguageToggle variant="light" />
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-ink hi-leading">
              {language === 'hi'
                ? 'ग्रामीण विद्यालयों की दैनिक कक्षा पंजिका और पाठ योजना'
                : 'Daily classroom register and weekly lesson planner for rural schools'}
            </h1>
            <p className="text-base text-inkSecondary devanagari-safe">
              {t('auth.signInSubtitle')}
            </p>
          </div>

          {/* Signature Product Preview Moment */}
          <div className="register-sheet overflow-hidden">
            <div className="px-4 py-3 border-b border-stoneRule flex items-center justify-between gap-2 bg-chalk/60">
              <div className="min-w-0">
                <div className="text-sm font-medium text-ink truncate hi-leading">
                  {language === 'hi'
                    ? 'प्राथमिक विद्यालय रामपुर — कक्षा 4–5 संयुक्त'
                    : 'Prathmik Vidyalaya Rampur — Grades 4–5'}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-river shrink-0">
                <span className="w-2 h-2 rounded-full bg-river" aria-hidden="true" />
                <span>{language === 'hi' ? 'ऑफ़लाइन तैयार' : 'Offline ready'}</span>
              </span>
            </div>

            <div className="divide-y divide-stoneRule">
              {REGISTER_PREVIEW_ROWS.map((row) => (
                <div
                  key={row.roll}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 font-mono text-xs text-mutedStone tabular-num">
                      {row.roll}
                    </span>
                    <span className="text-ink truncate hi-leading">
                      {language === 'hi' ? row.nameHi : row.nameEn}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded-md ${
                      row.status === 'present'
                        ? 'bg-riverSoft text-river'
                        : row.status === 'absent'
                        ? 'bg-terracottaSoft text-terracotta'
                        : 'bg-marigoldSoft text-marigold'
                    }`}
                  >
                    {row.status === 'present'
                      ? t('attendance.statusPresent')
                      : row.status === 'absent'
                      ? t('attendance.statusAbsent')
                      : t('attendance.statusLate')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="text-xs text-mutedStone font-mono">
          {language === 'hi'
            ? 'हिन्दी और अंग्रेज़ी · ऑफ़लाइन-प्रथम पंजिका'
            : 'Hindi & English · Offline-first register'}
        </div>
      </section>

      {/* Right: Sign In Form & Demo Switcher */}
      <section className="lg:col-span-6 px-6 py-8 sm:px-10 lg:px-14 flex flex-col justify-center">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="hidden lg:flex justify-end">
            <LanguageToggle variant="light" />
          </div>

          {!effectiveOnline && (
            <div
              role="alert"
              className="rounded-xl border border-stoneRule bg-marigoldSoft p-3.5 flex items-start gap-2.5 text-sm text-ink"
            >
              <WifiOff className="w-4 h-4 text-marigold shrink-0 mt-1" strokeWidth={1.5} aria-hidden="true" />
              <span className="hi-leading">{t('auth.networkError')}</span>
            </div>
          )}

          <div className="register-sheet p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-stoneRule pb-4">
              <h2 className="text-lg font-medium text-ink hi-leading">
                {mode === 'login' ? t('auth.signInTitle') : t('auth.registerTitle')}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === 'login' ? 'register' : 'login'));
                  setErrorMessage(null);
                }}
                className="text-xs font-medium text-inkSecondary hover:text-ink underline underline-offset-4 py-1"
              >
                {mode === 'login' ? t('auth.switchToRegister') : t('auth.switchToLogin')}
              </button>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-terracotta/25 bg-terracottaSoft px-4 py-3 text-sm text-terracotta hi-leading"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    {t('auth.nameLabel')}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('auth.namePlaceholder')}
                    className="w-full h-12 rounded-lg border border-stoneRule bg-chalk/60 px-3.5 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  {t('auth.phoneLabel')}
                </label>
                <div className="relative">
                  <Phone
                    className="w-4 h-4 text-mutedStone absolute left-3.5 top-1/2 -translate-y-1/2"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    id="auth-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('auth.phonePlaceholder')}
                    className="w-full h-12 rounded-lg border border-stoneRule bg-chalk/60 pl-10 pr-3.5 font-mono text-sm text-ink tabular-num focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  {t('auth.passwordLabel')}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  className="w-full h-12 rounded-lg border border-stoneRule bg-chalk/60 px-3.5 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-role"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    {t('auth.roleLabel')}
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value === 'headmaster' ? 'headmaster' : 'teacher')
                    }
                    className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3.5 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  >
                    <option value="teacher">{t('auth.roleTeacher')}</option>
                    <option value="headmaster">{t('auth.roleHeadmaster')}</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-lg bg-blackboard text-white font-medium text-sm hover:bg-blackboardSoft active:scale-[0.99] transition-colors duration-150 disabled:opacity-60"
              >
                {submitting
                  ? t('auth.signingIn')
                  : mode === 'login'
                  ? t('auth.signInAction')
                  : t('auth.registerAction')}
              </button>
            </form>
          </div>

          {/* Quiet Demo Accounts List */}
          <div className="register-sheet overflow-hidden">
            <div className="px-4 py-3 border-b border-stoneRule bg-chalk/50">
              <h3 className="text-sm font-medium text-ink hi-leading">
                {t('auth.demoHeading')}
              </h3>
              <p className="text-xs text-mutedStone mt-0.5 hi-leading">
                {t('auth.demoHint')}
              </p>
            </div>

            <div className="divide-y divide-stoneRule">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDemoLogin(account)}
                  className="w-full min-h-[52px] px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-raised/60 transition-colors duration-150 disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-ink text-sm hi-leading">
                      {t(account.nameKey)}
                    </div>
                    <div className="text-xs text-mutedStone hi-leading">
                      {t(account.roleKey)}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2.5">
                    <span className="text-xs font-mono text-mutedStone tabular-num">
                      {account.phone}
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded border border-stoneRule bg-chalk text-inkSecondary">
                      {account.badgeText}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
