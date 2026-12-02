import mongoose from 'mongoose';
import { createBilingualField } from '../utils/schemaHelpers.js';
import { SUPPORTED_LANGUAGES } from './User.js';

export const REMINDER_TYPES = ['feedback', 'attendance', 'lesson', 'system'];
export const REMINDER_CHANNELS = ['in_app', 'telegram', 'email', 'whatsapp'];
export const REMINDER_STATUSES = ['queued', 'sent', 'acknowledged', 'completed'];

const reminderLogSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassRoom',
      default: null,
    },
    type: {
      type: String,
      enum: REMINDER_TYPES,
      required: true,
    },
    channel: {
      type: String,
      enum: REMINDER_CHANNELS,
      default: 'in_app',
    },
    language: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'hi',
    },
    title: createBilingualField(false),
    message: createBilingualField(true),
    status: {
      type: String,
      enum: REMINDER_STATUSES,
      default: 'sent',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    n8nExecutionId: {
      type: String,
      trim: true,
      default: '',
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'reminderLogs',
  }
);

reminderLogSchema.index({ teacherId: 1, status: 1, sentAt: -1 });
reminderLogSchema.index({ schoolId: 1, sentAt: -1 });

export const ReminderLog =
  mongoose.models.ReminderLog || mongoose.model('ReminderLog', reminderLogSchema);
