import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const schema = new mongoose.Schema(
  {
    orgName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, minlength: 8, select: false },
    googleId: { type: String, unique: true, sparse: true, select: false },
    avatar: { type: String, default: '' },
    emailVerified: { type: Boolean, default: false },
    role: { type: String, enum: ['donor', 'recipient'], required: true },
    city: { type: String, default: 'Hyderabad' },
    address: { type: String, default: 'Campus pickup gate' },
    phone: { type: String, default: '' },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.googleId;
        delete ret.__v;
        return ret;
      },
    },
  },
);

schema.pre('save', async function hashPassword() {
  if (this.password && this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

schema.methods.checkPassword = function checkPassword(candidate) {
  if (!this.password) return Promise.resolve(false);
  return bcrypt.compare(candidate, this.password);
};

export default mongoose.model('User', schema);

