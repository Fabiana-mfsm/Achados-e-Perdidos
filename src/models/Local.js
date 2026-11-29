import mongoose from "mongoose";

const localSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true, unique: true },
    referencia: { type: String, trim: true, default: "" }
  },
  { timestamps: true }
);

export default mongoose.model("Local", localSchema);