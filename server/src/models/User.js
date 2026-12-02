import mongoose from 'mongoose';

export const USER_ROLES = ['teacher', 'headmaster', 'admin'];
export const SUPPORTED_LANGUAGES = ['hi', 'en'];

const userSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'teacher',
    },
    assignedClassIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ClassRoom' }],
      default: [],
    },
    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'hi',
    },
    telegramChatId: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

/**
 * Return a safe public projection matching API contract (no passwordHash).
 */
userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    _id: this._id,
    name: this.name,
    phone: this.phone,
    role: this.role,
    schoolId: this.schoolId,
    assignedClassIds: this.assignedClassIds || [],
    preferredLanguage: this.preferredLanguage,
    telegramChatId: this.telegramChatId || '',
  };
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.models.User || mongoose.model('User', userSchema);
