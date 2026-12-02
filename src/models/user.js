import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
    accuracy: { type: Number, default: null, min: 0 },
    address: { type: String, default: null },
    city: { type: String, default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    cpfHash: { type: String, required: true, unique: true, select: false },
    password: { type: String, required: true, select: false },
    familyCode: { type: String, unique: true, sparse: true, uppercase: true },
    role: { type: String, enum: ["parent", "child"], required: true },
    children: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // Última posição conhecida: permanece disponível mesmo após desconexão/reinício.
    currentLocation: { type: locationSchema, default: null },
    lastLocations: { type: [locationSchema], default: [] },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
