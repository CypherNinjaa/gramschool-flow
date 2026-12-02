import mongoose from 'mongoose';
import { createBilingualField } from '../utils/schemaHelpers.js';

const classRoomSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    name: createBilingualField(true),
    grade: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },
    isMultiGrade: {
      type: Boolean,
      default: false,
    },
    gradesCovered: {
      type: [Number],
      default: [],
    },
    subjects: {
      type: [createBilingualField(true)],
      default: [],
    },
    primaryTeacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    section: {
      type: String,
      trim: true,
      default: 'A',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'classes',
  }
);

classRoomSchema.index({ schoolId: 1, grade: 1 });

export const ClassRoom =
  mongoose.models.ClassRoom || mongoose.model('ClassRoom', classRoomSchema);
