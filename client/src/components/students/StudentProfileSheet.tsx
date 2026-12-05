import React, { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { StudentDashboardResponse } from '@/types/domain';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Badge } from '@/components/ui/Badge';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';

interface StudentProfileSheetProps {
  studentId: string | null;
  onClose: () => void;
}

export const StudentProfileSheet: React.FC<StudentProfileSheetProps> = ({
  studentId,
  onClose,
}) => {
  const [data, setData] = useState<StudentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) {
      setData(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    apiRequest<StudentDashboardResponse>(`/api/students/${studentId}/profile`)
      .then((res) => setData(res))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Unable to load student profile')
      )
      .finally(() => setLoading(false));
  }, [studentId]);

  const historyPager = usePagination(data?.attendanceHistory || [], 6);

  return (
    <Dialog open={Boolean(studentId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-w-2xl"
        title={data?.student?.fullName || 'Student Profile'}
        description={
          data?.student
            ? data.student.classId
              ? `${data.student.classId.name}-${data.student.classId.section} · Roll #${data.student.rollNumber}`
              : `Graduated Alumni (${data.student.graduatedFromClass || 'Former Student'}${
                  data.student.graduatedSession ? ` · ${data.student.graduatedSession}` : ''
                })`
            : 'Personal, academic, and attendance details'
        }
      >
        {loading ? (
          <div className="py-10 text-center text-sm text-ink-muted">Loading student profile...</div>
        ) : error ? (
          <div className="rounded-lg border border-err-border bg-err-soft px-4 py-3 text-xs font-medium text-err">
            {error}
          </div>
        ) : data ? (
          <div className="space-y-4">
            {/* Personal & Academic Table */}
            <div className="rounded-xl border border-line overflow-hidden">
              <div className="border-b border-line bg-ground px-3.5 py-2 text-xs font-semibold text-ink">
                Personal & Class Details
              </div>
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-line">
                  <tr>
                    <th className="w-40 bg-ground/40 px-3.5 py-2 font-medium text-ink-secondary">
                      Student ID / Roll #
                    </th>
                    <td className="px-3.5 py-2 font-medium text-ink tabular">
                      {data.student.studentCode || '—'} (Roll #{data.student.rollNumber})
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-3.5 py-2 font-medium text-ink-secondary">
                      Login Email
                    </th>
                    <td className="px-3.5 py-2 text-ink">{data.student.email || '—'}</td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-3.5 py-2 font-medium text-ink-secondary">
                      Class & Room
                    </th>
                    <td className="px-3.5 py-2 text-ink">
                      {data.student.classId ? (
                        `${data.student.classId.name}-${data.student.classId.section} (Room ${
                          data.student.classId.roomNumber || '—'
                        })`
                      ) : (
                        <Badge variant="ok">
                          Graduated Alumni
                          {data.student.graduatedFromClass
                            ? ` · Last Class: ${data.student.graduatedFromClass}`
                            : ''}
                        </Badge>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-3.5 py-2 font-medium text-ink-secondary">
                      Class Teacher
                    </th>
                    <td className="px-3.5 py-2 text-ink">
                      {data.student.classId?.classTeacherId
                        ? `${data.student.classId.classTeacherId.fullName} (${data.student.classId.classTeacherId.employeeCode})`
                        : data.student.status === 'graduated'
                        ? `Graduated (${data.student.graduatedSession || 'Completed'})`
                        : 'Unassigned'}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-3.5 py-2 font-medium text-ink-secondary">
                      Guardian & Contact
                    </th>
                    <td className="px-3.5 py-2 text-ink tabular">
                      {data.student.guardianName || '—'}
                      {data.student.guardianPhone ? ` · ${data.student.guardianPhone}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-3.5 py-2 font-medium text-ink-secondary">
                      Gender / DOB
                    </th>
                    <td className="px-3.5 py-2 text-ink capitalize tabular">
                      {data.student.gender || '—'} / {data.student.dateOfBirth || '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Attendance Summary Table */}
            <div className="rounded-xl border border-line overflow-hidden">
              <div className="border-b border-line bg-ground px-3.5 py-2 text-xs font-semibold text-ink">
                Attendance Record
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-ground/60 text-ink-secondary">
                    <th className="px-3.5 py-2">Recorded Days</th>
                    <th className="px-3.5 py-2">Present</th>
                    <th className="px-3.5 py-2">Absent</th>
                    <th className="px-3.5 py-2">Late</th>
                    <th className="px-3.5 py-2">Attendance Rate</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-ink tabular">
                      {data.attendanceSummary.totalDays}
                    </td>
                    <td className="px-3.5 py-2 font-semibold text-ok tabular">
                      {data.attendanceSummary.presentDays}
                    </td>
                    <td className="px-3.5 py-2 font-semibold text-err tabular">
                      {data.attendanceSummary.absentDays}
                    </td>
                    <td className="px-3.5 py-2 font-semibold text-warn tabular">
                      {data.attendanceSummary.lateDays}
                    </td>
                    <td className="px-3.5 py-2 font-semibold text-cobalt tabular">
                      {data.attendanceSummary.rate !== null
                        ? `${data.attendanceSummary.rate}%`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="border-t border-line overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-ground text-ink-secondary">
                      <th className="px-3.5 py-2">Date</th>
                      <th className="px-3.5 py-2">Status</th>
                      <th className="px-3.5 py-2">Marked By</th>
                      <th className="px-3.5 py-2">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {historyPager.totalItems === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3.5 py-6 text-center text-ink-muted">
                          No attendance logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      historyPager.pageItems.map((item) => (
                        <tr key={item.date} className="hover:bg-ground/40">
                          <td className="px-3.5 py-2 font-medium text-ink tabular">{item.date}</td>
                          <td className="px-3.5 py-2">
                            <Badge
                              variant={
                                item.status === 'present'
                                  ? 'ok'
                                  : item.status === 'absent'
                                  ? 'err'
                                  : 'warn'
                              }
                              className={cn('capitalize text-[11px]')}
                            >
                              {item.status}
                            </Badge>
                          </td>
                          <td className="px-3.5 py-2 text-ink-secondary">{item.takenBy}</td>
                          <td className="px-3.5 py-2 text-ink-muted">{item.note || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {historyPager.totalItems > 6 && (
                <PaginationBar
                  totalItems={historyPager.totalItems}
                  currentPage={historyPager.currentPage}
                  pageSize={historyPager.pageSize}
                  onPageChange={historyPager.setCurrentPage}
                  onPageSizeChange={historyPager.setPageSize}
                  pageSizeOptions={[6, 12, 24]}
                  itemLabel="days"
                />
              )}
            </div>

            {/* Promotion & Academic Progression History */}
            {(data.student.promotionHistory?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-line overflow-hidden">
                <div className="border-b border-line bg-ground px-3.5 py-2 text-xs font-semibold text-ink">
                  Promotion & Academic History
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line bg-ground/60 text-ink-secondary">
                        <th className="px-3.5 py-2">Date</th>
                        <th className="px-3.5 py-2">Action</th>
                        <th className="px-3.5 py-2">From Class</th>
                        <th className="px-3.5 py-2">To Destination</th>
                        <th className="px-3.5 py-2">Roll #</th>
                        <th className="px-3.5 py-2">Session</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {[...(data.student.promotionHistory || [])]
                        .reverse()
                        .map((entry, idx) => (
                          <tr key={`${entry.promotedAt}-${idx}`} className="hover:bg-ground/40">
                            <td className="px-3.5 py-2 text-ink-secondary tabular">
                              {entry.promotedAt ? entry.promotedAt.slice(0, 10) : '—'}
                            </td>
                            <td className="px-3.5 py-2">
                              <Badge
                                variant={entry.action === 'graduated' ? 'ok' : 'cobalt'}
                                className="capitalize text-[11px]"
                              >
                                {entry.action}
                              </Badge>
                            </td>
                            <td className="px-3.5 py-2 text-ink">
                              {entry.fromClassName || '—'}
                            </td>
                            <td className="px-3.5 py-2 font-medium text-ink">
                              {entry.toClassName || '—'}
                            </td>
                            <td className="px-3.5 py-2 text-ink-secondary tabular">
                              {entry.fromRollNumber === entry.toRollNumber
                                ? entry.toRollNumber
                                : `${entry.fromRollNumber} -> ${entry.toRollNumber}`}
                            </td>
                            <td className="px-3.5 py-2 text-ink-secondary tabular">
                              {entry.academicSession || '—'}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};
