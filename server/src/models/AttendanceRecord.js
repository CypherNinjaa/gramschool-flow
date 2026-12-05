import mongoose from 'mongoose';

const attendanceEntrySchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    status: {
      type: String,
      enum: ['present', 'absent', 'late'],
      required: true,
    },
    note: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const attendanceRecordSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'ClassRoom', required: true },
    date: { type: String, required: true, trim: true },
    takenByTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    entries: { type: [attendanceEntrySchema], default: [] },
    summary: {
      total: { type: Number, default: 0 },
      present: { type: Number, default: 0 },
      absent: { type: Number, default: 0 },
      late: { type: Number, default: 0 },
    },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

attendanceRecordSchema.index({ classId: 1, date: 1 }, { unique: true });
attendanceRecordSchema.index({ schoolId: 1, date: 1 });

export const AttendanceRecord =
  mongoose.models.AttendanceRecord ||
  mongoose.model('AttendanceRecord', attendanceRecordSchema);
