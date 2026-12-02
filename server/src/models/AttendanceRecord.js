import mongoose from 'mongoose';

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'half_day'];

const attendanceEntrySchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    status: {
      type: String,
      enum: ATTENDANCE_STATUSES,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const attendanceRecordSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassRoom',
      required: true,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    entries: {
      type: [attendanceEntrySchema],
      default: [],
    },
    summary: {
      present: { type: Number, default: 0 },
      absent: { type: Number, default: 0 },
      late: { type: Number, default: 0 },
      halfDay: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    clientMutationId: {
      type: String,
      trim: true,
      default: undefined,
    },
    deviceTimestamp: {
      type: Date,
      default: Date.now,
    },
    syncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'attendanceRecords',
  }
);

attendanceRecordSchema.index({ classId: 1, date: 1 }, { unique: true });
attendanceRecordSchema.index({ clientMutationId: 1 }, { unique: true, sparse: true });
attendanceRecordSchema.index({ schoolId: 1, date: -1 });

export const AttendanceRecord =
  mongoose.models.AttendanceRecord ||
  mongoose.model('AttendanceRecord', attendanceRecordSchema);
