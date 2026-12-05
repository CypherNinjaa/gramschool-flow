import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ComplianceClassRow, ScheduleSlot, StudentRecord, AttendanceEntry } from '@/types/domain';
import { DAY_NAMES_SHORT, generateTimeRows, type TimetableBreakConfig } from './utils';

export function exportSchedulePdf({
  title,
  subtitle,
  slots,
  workStartTime = '08:00',
  workEndTime = '15:00',
  slotMinutes = 60,
  breakConfig,
  showClassInsteadOfTeacher = false,
}: {
  title: string;
  subtitle: string;
  slots: ScheduleSlot[];
  workStartTime?: string;
  workEndTime?: string;
  slotMinutes?: number;
  breakConfig?: TimetableBreakConfig;
  showClassInsteadOfTeacher?: boolean;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 40, 58);

  const timeRows = generateTimeRows(workStartTime, workEndTime, slotMinutes, breakConfig);
  const head = [['Time', ...DAY_NAMES_SHORT]];

  const body = timeRows.map((row) => {
    if (row.isBreak) {
      const breakText = row.label || 'Lunch Break';
      return [
        `${row.startTime}–${row.endTime}`,
        ...DAY_NAMES_SHORT.map(() => breakText),
      ];
    }
    const cells = DAY_NAMES_SHORT.map((_, dayIdx) => {
      const matching = slots.filter(
        (s) => s.dayOfWeek === dayIdx && s.startMin < row.endMin && s.endMin > row.startMin
      );
      if (matching.length === 0) return '—';
      return matching
        .map((s) => {
          const secondLine = showClassInsteadOfTeacher
            ? `${s.classId.name}-${s.classId.section}`
            : s.teacherId.fullName;
          return `${s.subjectId.name}\n${secondLine} (${s.startTime}-${s.endTime})`;
        })
        .join('\n\n');
    });
    return [`${row.startTime}–${row.endTime}`, ...cells];
  });

  autoTable(doc, {
    startY: 74,
    head,
    body,
    styles: {
      fontSize: 8.5,
      cellPadding: 7,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.75,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 78, fontStyle: 'bold', fillColor: [248, 250, 252] },
    },
    margin: { left: 40, right: 40 },
  });

  const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  doc.save(`${safeName || 'class-schedule'}.pdf`);
}

export function exportCompliancePdf({
  schoolName,
  date,
  rows,
}: {
  schoolName: string;
  date: string;
  rows: ComplianceClassRow[];
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`${schoolName} — Attendance Compliance Report`, 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date: ${date} | Generated: ${new Date().toLocaleString()}`, 40, 58);

  autoTable(doc, {
    startY: 74,
    head: [['Class', 'Room', 'Class Teacher', 'Status', 'Present', 'Absent', 'Late', 'Rate', 'Submitted At']],
    body: rows.map((r) => [
      `${r.className}-${r.section}`,
      r.roomNumber || '—',
      r.classTeacher ? `${r.classTeacher.fullName} (${r.classTeacher.employeeCode})` : 'Unassigned',
      r.status === 'submitted' ? 'Taken' : r.status === 'pending' ? 'Not Taken' : 'No Class Teacher',
      String(r.presentCount),
      String(r.absentCount),
      String(r.lateCount),
      r.attendanceRate !== null ? `${r.attendanceRate}%` : '—',
      r.submittedAt ? new Date(r.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—',
    ]),
    styles: {
      fontSize: 9,
      cellPadding: 7,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.75,
    },
    headStyles: {
      fillColor: [29, 78, 216],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    margin: { left: 40, right: 40 },
  });

  doc.save(`attendance-compliance-${date}.pdf`);
}

export function exportClassAttendancePdf({
  schoolName,
  className,
  date,
  takenBy,
  students,
  entries,
}: {
  schoolName: string;
  className: string;
  date: string;
  takenBy: string;
  students: StudentRecord[];
  entries: Map<string, AttendanceEntry>;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(`${schoolName} — Class Attendance Register`, 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Class: ${className} | Date: ${date} | Marked by: ${takenBy}`, 40, 58);

  autoTable(doc, {
    startY: 74,
    head: [['Roll #', 'Student Name', 'Guardian', 'Status', 'Note']],
    body: students.map((st) => {
      const entry = entries.get(st._id);
      const status = entry?.status ? entry.status.toUpperCase() : 'UNMARKED';
      return [st.rollNumber, st.fullName, st.guardianName || '—', status, entry?.note || '—'];
    }),
    styles: {
      fontSize: 9,
      cellPadding: 6,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.75,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
    },
    margin: { left: 40, right: 40 },
  });

  const safeClass = className.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`attendance-${safeClass}-${date}.pdf`);
}
