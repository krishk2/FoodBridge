import mongoose from 'mongoose';

const messModelSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    source: { type: String, default: 'mess_upload.csv' },
    recordCount: { type: Number, required: true },
    weights: { type: [Number], required: true },
    dishStats: { type: mongoose.Schema.Types.Mixed, required: true },
    meta: {
      dishes: { type: [String], required: true },
      maxStudents: { type: Number, required: true },
      maxCooked: { type: Number, required: true },
    },
    records: { type: [mongoose.Schema.Types.Mixed], default: [] },
    metrics: {
      messSamples: Number,
      baseMae: Number,
      finetunedMae: Number,
      maeDelta: Number,
      r2: Number,
      lambdaFt: Number,
      evalSplit: String,
    },
    trainedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export default mongoose.model('MessModel', messModelSchema);
