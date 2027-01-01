import mongoose, { Schema } from "mongoose";

const chunkSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    sourceId: { type: String, required: true, index: true },
    type: { type: String, required: true, index: true },
    pageContent: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    embedding: { type: [Number], required: true },
  },
  { timestamps: true }
);

chunkSchema.index({ userId: 1, sourceId: 1 });

const Chunk = mongoose.model("Chunk", chunkSchema);
export default Chunk;
