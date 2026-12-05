import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    colorToken: {
      type: String,
      enum: ['cobalt', 'teal', 'plum', 'ochre', 'forest', 'coral'],
      default: 'cobalt',
    },
    weeklyTargetPeriods: { type: Number, default: 5 },
  },
  { timestamps: true }
);

subjectSchema.index({ schoolId: 1, code: 1 }, { unique: true });

export const Subject = mongoose.models.Subject || mongoose.model('Subject', subjectSchema);
