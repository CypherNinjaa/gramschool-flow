import mongoose from 'mongoose';
import { SUPPORTED_LANGUAGES } from './User.js';

export const COMPREHENSION_LEVELS = ['low', 'medium', 'high'];

const feedbackEntrySchema = new mongoose.Schema(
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
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    lessonPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LessonPlan',
      default: null,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    language: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'hi',
    },
    engagementScore: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comprehensionLevel: {
      type: String,
      enum: COMPREHENSION_LEVELS,
      required: true,
    },
    notes: {
      type: String,
      required: true,
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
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
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'feedbackEntries',
  }
);

feedbackEntrySchema.index({ clientMutationId: 1 }, { unique: true, sparse: true });
feedbackEntrySchema.index({ classId: 1, submittedAt: -1 });
feedbackEntrySchema.index({ schoolId: 1, submittedAt: -1 });

export const FeedbackEntry =
  mongoose.models.FeedbackEntry || mongoose.model('FeedbackEntry', feedbackEntrySchema);
