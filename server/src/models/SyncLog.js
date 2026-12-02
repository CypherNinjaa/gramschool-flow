import mongoose from 'mongoose';

const conflictItemSchema = new mongoose.Schema(
  {
    clientMutationId: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, default: '' },
    reason: { type: String, required: true },
    resolution: { type: String, required: true },
    deviceTimestamp: { type: Date, default: null },
    serverTimestamp: { type: Date, default: null },
    overwrittenSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    incomingPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    resolvedByHeadmaster: { type: Boolean, default: false },
  },
  { _id: false }
);

const syncLogSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deviceId: {
      type: String,
      required: true,
      trim: true,
    },
    batchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    totalMutations: { type: Number, default: 0 },
    acceptedCount: { type: Number, default: 0 },
    duplicateCount: { type: Number, default: 0 },
    conflictCount: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 },
    conflicts: {
      type: [conflictItemSchema],
      default: [],
    },
    syncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'syncLogs',
  }
);

syncLogSchema.index({ userId: 1, syncedAt: -1 });
syncLogSchema.index({ schoolId: 1, syncedAt: -1 });

export const SyncLog = mongoose.models.SyncLog || mongoose.model('SyncLog', syncLogSchema);
