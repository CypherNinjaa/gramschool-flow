import mongoose from 'mongoose';
import { createBilingualField, createBilingualListField } from '../utils/schemaHelpers.js';

export const LESSON_STATUSES = ['draft', 'scheduled', 'in_progress', 'completed'];

export const LESSON_STATUS_RANK = {
  draft: 0,
  scheduled: 1,
  in_progress: 2,
  completed: 3,
};

const lessonDaySchema = new mongoose.Schema(
  {
    dayIndex: { type: Number, required: true, min: 1, max: 6 },
    dayName: createBilingualField(true),
    topic: createBilingualField(true),
    objectives: createBilingualListField(),
    activities: createBilingualListField(),
    teachingAids: createBilingualListField(),
    assessment: createBilingualField(false),
    homework: createBilingualField(false),
    multiGradeTip: createBilingualField(false),
    durationMinutes: { type: Number, default: 40, min: 15, max: 120 },
  },
  { _id: false }
);

const lessonPlanSchema = new mongoose.Schema(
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
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    weekStartDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    subject: createBilingualField(true),
    curriculumUnit: createBilingualField(false),
    focusNotes: {
      type: String,
      trim: true,
      default: '',
    },
    days: {
      type: [lessonDaySchema],
      default: [],
    },
    status: {
      type: String,
      enum: LESSON_STATUSES,
      default: 'draft',
    },
    generatedBy: {
      type: String,
      enum: ['n8n-agent', 'template', 'manual'],
      default: 'template',
    },
    n8nExecutionId: {
      type: String,
      trim: true,
      default: '',
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'lessonPlans',
  }
);

lessonPlanSchema.index({ schoolId: 1, classId: 1, weekStartDate: -1 });
lessonPlanSchema.index({ teacherId: 1, status: 1 });

export const LessonPlan =
  mongoose.models.LessonPlan || mongoose.model('LessonPlan', lessonPlanSchema);
