import bcrypt from "bcryptjs";
import { Schema, model, type Model } from "mongoose";

export const USER_ROLES = ["customer", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface IUser {
  name: string;
  email: string;
  phone?: string | null;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserMethods {
  comparePassword(candidate: string): Promise<boolean>;
}

export interface UserModelType extends Model<IUser, Record<string, never>, IUserMethods> {
  hashPassword(plain: string): Promise<string>;
}

const userSchema = new Schema<IUser, UserModelType, IUserMethods>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, trim: true, maxlength: 20 },
    // Never returned by queries unless explicitly selected (login only).
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: "customer", index: true },
  },
  { timestamps: true },
);

userSchema.methods.comparePassword = function comparePassword(
  candidate: string,
): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.statics.hashPassword = function hashPassword(
  plain: string,
): Promise<string> {
  return bcrypt.hash(plain, 12);
};

export const UserModel = model<IUser, UserModelType>("User", userSchema);

/** Shape sent to the frontend — never includes the password hash. */
export function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
  };
}
