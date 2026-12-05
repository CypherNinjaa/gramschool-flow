import mongoose from 'mongoose';

const classRoomSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    name: { type: String, required: true, trim: true },
    section: { type: String, default: 'A', trim: true },
    roomNumber: { type: String, default: '', trim: true },
    academicYear: { type: String, default: '2026-27', trim: true },
    classTeacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

classRoomSchema.index({ schoolId: 1, name: 1, section: 1 }, { unique: true });
classRoomSchema.index(
  { schoolId: 1, classTeacherId: 1 },
  {
    unique: true,
    partialFilterExpression: { classTeacherId: { $type: 'objectId' } },
  }
);

export const ClassRoom =
  mongoose.models.ClassRoom || mongoose.model('ClassRoom', classRoomSchema);
