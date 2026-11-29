import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
  {
    descricao: { type: String, required: true, trim: true },
    categoria: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Categoria",
      required: true
    },
    local: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Local",
      required: true
    },
    detalheLocal: { type: String, trim: true, default: "" },
    data: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["perdido", "encontrado", "devolvido"],
      default: "encontrado"
    },
    retiradoPor: { type: String, trim: true, default: null },
    dataDevolucao: { type: Date, default: null }
  },
  { timestamps: true }
);

export default mongoose.model("Item", itemSchema);