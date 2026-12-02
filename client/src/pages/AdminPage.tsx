import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Shield, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { ApiError, OfflineError, api } from '../services/api';
import type { AdminOverview, AdminStaffUser, Language, UserRole } from '../types/domain';
import { getBilingualText } from '../utils/bilingual';
import { formatNumber, formatTimeShort } from '../utils/date';

type AdminTab = 'staff' | 'classes' | 'school';

export function AdminPage() {
  const { t } = useTranslation();
  const { user, language, effectiveOnline, triggerSync } = useApp();

  const isAuthorized = user?.role === 'admin' || user?.role === 'headmaster';

  const [activeTab, setActiveTab] = useState<AdminTab>('staff');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Staff creation form
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('Teacher@123');
  const [staffRole, setStaffRole] = useState<UserRole>('teacher');
  const [staffLang, setStaffLang] = useState<Language>('hi');
  const [submittingStaff, setSubmittingStaff] = useState(false);

  // Class creation form
  const [classEn, setClassEn] = useState('');
  const [classHi, setClassHi] = useState('');
  const [classGrade, setClassGrade] = useState<number>(4);
  const [isMultiGrade, setIsMultiGrade] = useState(false);
  const [submittingClass, setSubmittingClass] = useState(false);

  // Student enrollment form
  const [studentClassId, setStudentClassId] = useState('');
  const [studentRoll, setStudentRoll] = useState<number>(1);
  const [studentName, setStudentName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [submittingStudent, setSubmittingStudent] = useState(false);

  // School profile form
  const [schoolEn, setSchoolEn] = useState('');
  const [schoolHi, setSchoolHi] = useState('');
  const [village, setVillage] = useState('');
  const [block, setBlock] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [submittingSchool, setSubmittingSchool] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    if (!effectiveOnline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.fetchAdminOverview();
      setOverview(data);
      if (data.classes.length > 0 && !studentClassId) {
        setStudentClassId(data.classes[0]._id);
      }
      if (data.school) {
        setSchoolEn(data.school.name?.en || '');
        setSchoolHi(data.school.name?.hi || '');
        setVillage(data.school.village || '');
        setBlock(data.school.block || '');
        setDistrict(data.school.district || '');
        setStateName(data.school.state || '');
        setAcademicYear(data.school.academicYear || '2026-27');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setNotice({ type: 'error', text: err.message });
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, effectiveOnline, studentClassId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleError = (err: unknown) => {
    if (err instanceof OfflineError) {
      setNotice({ type: 'error', text: t('admin.offlineRequired') });
    } else if (err instanceof ApiError) {
      setNotice({ type: 'error', text: err.message });
    } else {
      setNotice({ type: 'error', text: t('common.errorGeneric') });
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSubmittingStaff(true);
    try {
      await api.createAdminUser({
        name: staffName.trim(),
        phone: staffPhone.trim(),
        password: staffPassword,
        role: staffRole,
        preferredLanguage: staffLang,
      });
      setStaffName('');
      setStaffPhone('');
      setNotice({ type: 'success', text: t('admin.staffCreated') });
      await loadOverview();
    } catch (err) {
      handleError(err);
    } finally {
      setSubmittingStaff(false);
    }
  };

  const handleToggleStaffActive = async (member: AdminStaffUser) => {
    setNotice(null);
    try {
      await api.updateAdminUser(member._id, { isActive: !member.isActive });
      setNotice({ type: 'success', text: t('admin.staffUpdated') });
      await loadOverview();
    } catch (err) {
      handleError(err);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSubmittingClass(true);
    try {
      const gradesCovered =
        isMultiGrade && classGrade < 8 ? [classGrade, classGrade + 1] : [classGrade];
      const res = await api.createClass({
        name: { en: classEn.trim(), hi: classHi.trim() },
        grade: Number(classGrade),
        isMultiGrade,
        gradesCovered,
        subjects: [
          { en: 'Mathematics', hi: 'गणित' },
          { en: 'Hindi', hi: 'हिन्दी' },
        ],
      });
      if (res.class) {
        await db.classes.put(res.class);
        setStudentClassId(res.class._id);
      }
      setClassEn('');
      setClassHi('');
      setIsMultiGrade(false);
      setNotice({ type: 'success', text: t('admin.classCreated') });
      await loadOverview();
      await triggerSync();
    } catch (err) {
      handleError(err);
    } finally {
      setSubmittingClass(false);
    }
  };

  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentClassId) return;
    setNotice(null);
    setSubmittingStudent(true);
    try {
      const res = await api.createStudent({
        classId: studentClassId,
        rollNo: Number(studentRoll),
        name: studentName.trim(),
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
        preferredLanguage: language,
      });
      if (res.student) {
        await db.students.put(res.student);
      }
      setStudentName('');
      setGuardianName('');
      setGuardianPhone('');
      setStudentRoll((r) => r + 1);
      setNotice({ type: 'success', text: t('admin.studentEnrolled') });
      await loadOverview();
    } catch (err) {
      handleError(err);
    } finally {
      setSubmittingStudent(false);
    }
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSubmittingSchool(true);
    try {
      await api.updateAdminSchool({
        name: { en: schoolEn.trim(), hi: schoolHi.trim() },
        village: village.trim(),
        block: block.trim(),
        district: district.trim(),
        state: stateName.trim(),
        academicYear: academicYear.trim(),
      });
      setNotice({ type: 'success', text: t('admin.schoolSaved') });
      await loadOverview();
      await triggerSync();
    } catch (err) {
      handleError(err);
    } finally {
      setSubmittingSchool(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="max-w-xl register-sheet p-6 space-y-4">
        <div className="flex items-center gap-2.5 text-terracotta">
          <Shield className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          <h1 className="text-lg font-medium text-ink hi-leading">
            {t('admin.restrictedTitle')}
          </h1>
        </div>
        <p className="text-sm text-inkSecondary devanagari-safe">
          {t('admin.restrictedBody')}
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-lg bg-blackboard text-white px-4 h-11 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150"
        >
          {t('admin.backToRegister')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
            {t('admin.title')}
          </h1>
          <p className="text-sm text-inkSecondary devanagari-safe">
            {t('admin.subtitle')}
          </p>
        </div>

        {overview?.school && (
          <div className="font-mono text-xs text-mutedStone border border-stoneRule bg-paper px-3 py-2 rounded-lg tabular-num shrink-0">
            {t('admin.udiseLabel')}: {overview.school.udiseCode}
          </div>
        )}
      </div>

      {/* 4 Clean Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="register-sheet p-4 sm:p-5">
          <div className="text-xs text-mutedStone">{t('admin.statStaff')}</div>
          <div className="text-2xl sm:text-3xl font-medium text-ink mt-1 tabular-num">
            {formatNumber(overview?.stats.usersCount ?? 0, language)}
          </div>
        </div>
        <div className="register-sheet p-4 sm:p-5">
          <div className="text-xs text-mutedStone">{t('admin.statClasses')}</div>
          <div className="text-2xl sm:text-3xl font-medium text-ink mt-1 tabular-num">
            {formatNumber(overview?.stats.classesCount ?? 0, language)}
          </div>
        </div>
        <div className="register-sheet p-4 sm:p-5">
          <div className="text-xs text-mutedStone">{t('admin.statStudents')}</div>
          <div className="text-2xl sm:text-3xl font-medium text-ink mt-1 tabular-num">
            {formatNumber(overview?.stats.studentsCount ?? 0, language)}
          </div>
        </div>
        <div className="register-sheet p-4 sm:p-5">
          <div className="text-xs text-mutedStone">{t('admin.statSyncs')}</div>
          <div className="text-2xl sm:text-3xl font-medium text-ink mt-1 tabular-num">
            {formatNumber(overview?.stats.syncBatchesCount ?? 0, language)}
          </div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm hi-leading ${
            notice.type === 'error'
              ? 'bg-terracottaSoft border-terracotta/25 text-terracotta'
              : 'bg-riverSoft border-river/25 text-blackboard'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Quiet Underline Tabs */}
      <div className="border-b border-stoneRule flex flex-wrap items-center gap-x-5 gap-y-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'staff'}
          onClick={() => setActiveTab('staff')}
          className={`pb-3 text-sm border-b-2 transition-colors duration-150 inline-flex items-center gap-2 ${
            activeTab === 'staff'
              ? 'border-blackboard text-ink font-medium'
              : 'border-transparent text-mutedStone hover:text-ink'
          }`}
        >
          <Users className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{t('admin.tabStaff')}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'classes'}
          onClick={() => setActiveTab('classes')}
          className={`pb-3 text-sm border-b-2 transition-colors duration-150 inline-flex items-center gap-2 ${
            activeTab === 'classes'
              ? 'border-blackboard text-ink font-medium'
              : 'border-transparent text-mutedStone hover:text-ink'
          }`}
        >
          <UserPlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{t('admin.tabClasses')}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'school'}
          onClick={() => setActiveTab('school')}
          className={`pb-3 text-sm border-b-2 transition-colors duration-150 inline-flex items-center gap-2 ${
            activeTab === 'school'
              ? 'border-blackboard text-ink font-medium'
              : 'border-transparent text-mutedStone hover:text-ink'
          }`}
        >
          <Building2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{t('admin.tabSchool')}</span>
        </button>
      </div>

      {loading && !overview ? (
        <div className="register-sheet p-6 text-sm text-inkSecondary">
          {t('common.loading')}
        </div>
      ) : activeTab === 'staff' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Staff Form */}
          <form
            onSubmit={handleCreateStaff}
            className="lg:col-span-5 register-sheet p-5 space-y-4"
          >
            <h2 className="text-base font-medium text-ink border-b border-stoneRule pb-3">
              {t('admin.addStaffHeading')}
            </h2>

            <div>
              <label htmlFor="adm-staff-name" className="block text-xs font-medium text-inkSecondary mb-1">
                {t('admin.staffName')}
              </label>
              <input
                id="adm-staff-name"
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="adm-staff-phone" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.staffPhone')}
                </label>
                <input
                  id="adm-staff-phone"
                  type="tel"
                  required
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-staff-pass" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.staffPassword')}
                </label>
                <input
                  id="adm-staff-pass"
                  type="text"
                  required
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="adm-staff-role" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.staffRole')}
                </label>
                <select
                  id="adm-staff-role"
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:outline-none"
                >
                  <option value="teacher">{t('auth.roleTeacher')}</option>
                  <option value="headmaster">{t('auth.roleHeadmaster')}</option>
                  {user?.role === 'admin' && <option value="admin">Admin</option>}
                </select>
              </div>
              <div>
                <label htmlFor="adm-staff-lang" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.staffLang')}
                </label>
                <select
                  id="adm-staff-lang"
                  value={staffLang}
                  onChange={(e) => setStaffLang(e.target.value as Language)}
                  className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:outline-none"
                >
                  <option value="hi">हिन्दी</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingStaff}
              className="w-full h-12 rounded-lg bg-blackboard text-white text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>{t('admin.addStaffBtn')}</span>
            </button>
          </form>

          {/* Staff Directory */}
          <section className="lg:col-span-7 register-sheet overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stoneRule bg-paper">
              <h2 className="text-base font-medium text-ink hi-leading">
                {t('admin.staffListHeading')}
              </h2>
            </div>
            <div className="divide-y divide-stoneRule">
              {(overview?.users || []).map((member) => {
                const isSelf = member._id === user?._id;
                return (
                  <div
                    key={member._id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-paper"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm sm:text-base text-ink hi-leading">
                          {member.name}
                        </span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-raised text-inkSecondary">
                          {member.role}
                        </span>
                        <span
                          className={`font-mono text-xs px-2 py-0.5 rounded ${
                            member.isActive
                              ? 'bg-riverSoft text-river'
                              : 'bg-terracottaSoft text-terracotta'
                          }`}
                        >
                          {member.isActive ? t('admin.statusActive') : t('admin.statusInactive')}
                        </span>
                      </div>
                      <div className="font-mono text-xs text-mutedStone tabular-num">
                        {member.phone} · {member.preferredLanguage.toUpperCase()}
                      </div>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => void handleToggleStaffActive(member)}
                        className="h-10 px-3.5 rounded-lg border border-stoneRule bg-chalk text-xs font-medium text-ink hover:bg-raised transition-colors duration-150 shrink-0"
                      >
                        {member.isActive ? t('admin.deactivateBtn') : t('admin.activateBtn')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : activeTab === 'classes' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Create Classroom Form */}
            <form onSubmit={handleCreateClass} className="register-sheet p-5 space-y-4">
              <h2 className="text-base font-medium text-ink border-b border-stoneRule pb-3">
                {t('admin.addClassHeading')}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-cls-en" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.classEn')}
                  </label>
                  <input
                    id="adm-cls-en"
                    type="text"
                    required
                    value={classEn}
                    onChange={(e) => setClassEn(e.target.value)}
                    placeholder="Grade 6"
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="adm-cls-hi" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.classHi')}
                  </label>
                  <input
                    id="adm-cls-hi"
                    type="text"
                    required
                    value={classHi}
                    onChange={(e) => setClassHi(e.target.value)}
                    placeholder="कक्षा 6"
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="w-40">
                  <label htmlFor="adm-cls-grade" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.classGrade')}
                  </label>
                  <input
                    id="adm-cls-grade"
                    type="number"
                    min={1}
                    max={8}
                    required
                    value={classGrade}
                    onChange={(e) => setClassGrade(Number(e.target.value))}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={isMultiGrade}
                    onChange={(e) => setIsMultiGrade(e.target.checked)}
                    className="w-4 h-4 accent-blackboard"
                  />
                  <span>{t('admin.multiGradeToggle')}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submittingClass}
                className="w-full h-12 rounded-lg bg-blackboard text-white text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-60"
              >
                {t('admin.addClassBtn')}
              </button>
            </form>

            {/* Enroll Student Form */}
            <form onSubmit={handleEnrollStudent} className="register-sheet p-5 space-y-4">
              <h2 className="text-base font-medium text-ink border-b border-stoneRule pb-3">
                {t('admin.enrollStudentHeading')}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="adm-st-cls" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.studentClass')}
                  </label>
                  <select
                    id="adm-st-cls"
                    value={studentClassId}
                    onChange={(e) => setStudentClassId(e.target.value)}
                    className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:outline-none"
                  >
                    {(overview?.classes || []).map((cls) => (
                      <option key={cls._id} value={cls._id}>
                        {getBilingualText(cls.name, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="adm-st-roll" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.studentRoll')}
                  </label>
                  <input
                    id="adm-st-roll"
                    type="number"
                    min={1}
                    required
                    value={studentRoll}
                    onChange={(e) => setStudentRoll(Number(e.target.value))}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="adm-st-name" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.studentName')}
                </label>
                <input
                  id="adm-st-name"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-st-gname" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.guardianName')}
                  </label>
                  <input
                    id="adm-st-gname"
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="adm-st-gphone" className="block text-xs font-medium text-inkSecondary mb-1">
                    {t('admin.guardianPhone')}
                  </label>
                  <input
                    id="adm-st-gphone"
                    type="tel"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingStudent || !studentClassId}
                className="w-full h-12 rounded-lg bg-blackboard text-white text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-60"
              >
                {t('admin.enrollBtn')}
              </button>
            </form>
          </div>

          {/* Active Classrooms Summary */}
          <section className="register-sheet overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stoneRule bg-paper">
              <h2 className="text-base font-medium text-ink hi-leading">
                {t('admin.classesListHeading')}
              </h2>
            </div>
            <div className="divide-y divide-stoneRule">
              {(overview?.classes || []).map((cls) => (
                <div
                  key={cls._id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 bg-paper"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-medium text-sm sm:text-base text-ink hi-leading">
                      {getBilingualText(cls.name, language)}
                    </span>
                    {cls.isMultiGrade && (
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-raised text-inkSecondary">
                        {t('lessons.multiGradeTag')} ({cls.gradesCovered.join(', ')})
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs text-mutedStone tabular-num">
                    {t('admin.enrolledCount', { count: cls.studentCount })}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* School Profile Form */}
          <form
            onSubmit={handleSaveSchool}
            className="lg:col-span-6 register-sheet p-5 space-y-4"
          >
            <h2 className="text-base font-medium text-ink border-b border-stoneRule pb-3">
              {t('admin.schoolProfileHeading')}
            </h2>

            <div>
              <label htmlFor="adm-sch-en" className="block text-xs font-medium text-inkSecondary mb-1">
                {t('admin.schoolEn')}
              </label>
              <input
                id="adm-sch-en"
                type="text"
                required
                value={schoolEn}
                onChange={(e) => setSchoolEn(e.target.value)}
                className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adm-sch-hi" className="block text-xs font-medium text-inkSecondary mb-1">
                {t('admin.schoolHi')}
              </label>
              <input
                id="adm-sch-hi"
                type="text"
                required
                value={schoolHi}
                onChange={(e) => setSchoolHi(e.target.value)}
                className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="adm-sch-village" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.village')}
                </label>
                <input
                  id="adm-sch-village"
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-sch-block" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.block')}
                </label>
                <input
                  id="adm-sch-block"
                  type="text"
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-sch-district" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.district')}
                </label>
                <input
                  id="adm-sch-district"
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-sch-year" className="block text-xs font-medium text-inkSecondary mb-1">
                  {t('admin.academicYear')}
                </label>
                <input
                  id="adm-sch-year"
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingSchool}
              className="w-full h-12 rounded-lg bg-blackboard text-white text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-60"
            >
              {t('admin.saveSchoolBtn')}
            </button>
          </form>

          {/* Recent Sync Audit Log */}
          <section className="lg:col-span-6 register-sheet overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stoneRule bg-paper">
              <h2 className="text-base font-medium text-ink hi-leading">
                {t('admin.syncLogHeading')}
              </h2>
            </div>

            {overview && overview.recentSyncLogs.length > 0 ? (
              <div className="divide-y divide-stoneRule">
                {overview.recentSyncLogs.map((log) => (
                  <div key={log._id} className="p-4 space-y-1 bg-paper">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-ink">
                        {log.userName || log.deviceId}
                      </span>
                      <span className="font-mono text-xs text-mutedStone tabular-num">
                        {formatTimeShort(log.createdAt, language)}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-inkSecondary tabular-num">
                      {t('admin.syncLogMeta', {
                        accepted: log.acceptedCount,
                        total: log.mutationCount,
                        conflicts: log.conflictCount,
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 text-sm text-inkSecondary">
                {t('admin.syncLogEmpty')}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
