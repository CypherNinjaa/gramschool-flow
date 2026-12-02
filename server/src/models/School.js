import mongoose from 'mongoose';
import { createBilingualField } from '../utils/schemaHelpers.js';

const schoolSchema = new mongoose.Schema(
  {
    name: createBilingualField(true),
    udiseCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    village: { type: String, trim: true, default: '' },
    block: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: 'Uttar Pradesh' },
    academicYear: { type: String, trim: true, default: '2026-27' },
  },
  {
    timestamps: true,
    collection: 'schools',
  }
);

export const School = mongoose.models.School || mongoose.model('School', schoolSchema);
