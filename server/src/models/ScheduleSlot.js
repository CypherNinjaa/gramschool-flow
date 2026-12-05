import mongoose from 'mongoose';

const scheduleSlotSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'ClassRoom', required: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    dayOfWeek: { type: Number, min: 0, max: 6, required: true },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    startMin: { type: Number, min: 0, max: 1439, required: true },
    endMin: { type: Number, min: 1, max: 1440, required: true },
    room: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

scheduleSlotSchema.index({ schoolId: 1, dayOfWeek: 1, teacherId: 1, startMin: 1, endMin: 1 });
scheduleSlotSchema.index({ schoolId: 1, dayOfWeek: 1, classId: 1, startMin: 1, endMin: 1 });

export const ScheduleSlot =
  mongoose.models.ScheduleSlot || mongoose.model('ScheduleSlot', scheduleSlotSchema);
