import mongoose from 'mongoose';
import { SUPPORTED_LANGUAGES } from './User.js';

const studentSchema = new mongoose.Schema(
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
    rollNo: {
      type: Number,
      required: true,
      min: 1,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    guardianName: {
      type: String,
      trim: true,
      default: '',
    },
    guardianPhone: {
      type: String,
      trim: true,
      default: '',
    },
    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'hi',
    },
    grade: {
      type: Number,
      min: 1,
      max: 8,
      default: undefined,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'students',
  }
);

studentSchema.index({ classId: 1, rollNo: 1 });
studentSchema.index({ schoolId: 1, isActive: 1 });

export const Student = mongoose.models.Student || mongoose.model('Student', studentSchema);
