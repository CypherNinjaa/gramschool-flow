import mongoose from 'mongoose';

const schoolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: { type: String, default: '', trim: true },
    board: { type: String, default: 'CBSE', trim: true },
    academicSession: { type: String, default: '2026-27', trim: true },
    workStartTime: { type: String, default: '08:00', trim: true },
    workEndTime: { type: String, default: '15:00', trim: true },
    defaultSlotMinutes: { type: Number, default: 60 },
    breakEnabled: { type: Boolean, default: false },
    breakLabel: { type: String, default: 'Lunch Break', trim: true },
    breakStartTime: { type: String, default: '12:00', trim: true },
    breakEndTime: { type: String, default: '12:30', trim: true },
    activeDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export const School = mongoose.models.School || mongoose.model('School', schoolSchema);
