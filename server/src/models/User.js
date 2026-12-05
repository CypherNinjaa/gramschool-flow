import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    employeeCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'teacher'], required: true },
    status: {
      type: String,
      enum: ['active', 'blocked', 'deactivated'],
      default: 'active',
    },
    phone: { type: String, default: '', trim: true },
    specialization: { type: String, default: '', trim: true },
    subjectIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.index({ schoolId: 1, role: 1, status: 1 });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
