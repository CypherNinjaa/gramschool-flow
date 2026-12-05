import mongoose from 'mongoose';

const promotionEntrySchema = new mongoose.Schema(
  {
    fromClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'ClassRoom', default: null },
    fromClassName: { type: String, default: '', trim: true },
    toClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'ClassRoom', default: null },
    toClassName: { type: String, default: '', trim: true },
    fromRollNumber: { type: String, default: '', trim: true },
    toRollNumber: { type: String, default: '', trim: true },
    academicSession: { type: String, default: '', trim: true },
    action: { type: String, enum: ['promoted', 'graduated', 'transferred'], required: true },
    note: { type: String, default: '', trim: true },
    promotedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    promotedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassRoom',
      default: null,
      required: function () {
        return this.status !== 'graduated';
      },
    },
    rollNumber: { type: String, required: true, trim: true },
    studentCode: { type: String, trim: true, uppercase: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    passwordHash: { type: String, default: '', select: false },
    fullName: { type: String, required: true, trim: true },
    guardianName: { type: String, default: '', trim: true },
    guardianPhone: { type: String, default: '', trim: true },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', ''],
      default: '',
    },
    dateOfBirth: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['active', 'graduated', 'inactive'],
      default: 'active',
    },
    graduatedAt: { type: Date, default: null },
    graduatedSession: { type: String, default: '', trim: true },
    graduatedFromClass: { type: String, default: '', trim: true },
    promotionHistory: {
      type: [promotionEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

studentSchema.index(
  { classId: 1, rollNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active', classId: { $type: 'objectId' } },
  }
);
studentSchema.index({ schoolId: 1, classId: 1 });
studentSchema.index(
  { schoolId: 1, studentCode: 1 },
  {
    unique: true,
    partialFilterExpression: { studentCode: { $type: 'string' } },
  }
);
studentSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string', $gt: '' } },
  }
);

export const Student = mongoose.models.Student || mongoose.model('Student', studentSchema);

export async function ensureStudentIndexes() {
  try {
    const indexes = await Student.collection.indexes();
    const rollIdx = indexes.find((idx) => idx.name === 'classId_1_rollNumber_1');
    if (rollIdx && rollIdx.partialFilterExpression?.status !== 'active') {
      await Student.collection.dropIndex('classId_1_rollNumber_1');
    }
  } catch (err) {
    if (err?.codeName !== 'NamespaceNotFound' && err?.code !== 26) {
      throw err;
    }
  }
  await Student.syncIndexes();
}
