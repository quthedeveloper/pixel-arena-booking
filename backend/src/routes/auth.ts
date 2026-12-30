import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {
  clearAuthCookie,
  issueAuthCookie,
  requireAuth,
} from "../middleware/auth";
import { UserModel, publicUser } from "../models/User";
import { ApiError, asyncHandler } from "../utils/http";

const router = Router();

// Slow down password guessing: 20 auth attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { message: "Too many attempts. Please wait and try again" } },
});

const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: z.string().trim().email("Please enter a valid email"),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email"),
  password: z.string().min(1, "Please enter your password"),
});

/**
 * POST /api/auth/register
 * Always creates a CUSTOMER. Any role sent by the client is ignored —
 * admin accounts are seeded / created by an existing admin, never public.
 */
router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    if (body.confirmPassword !== undefined && body.confirmPassword !== body.password) {
      throw new ApiError(400, "Passwords do not match");
    }

    const email = body.email.toLowerCase();
    const existing = await UserModel.findOne({ email }).lean();
    if (existing) {
      throw new ApiError(409, "An account with this email already exists. Try logging in");
    }

    const user = await UserModel.create({
      name: body.name,
      email,
      phone: body.phone,
      passwordHash: await UserModel.hashPassword(body.password),
      role: "customer",
    });

    const safeUser = publicUser(user);
    issueAuthCookie(res, safeUser);
    res.status(201).json({ user: safeUser, message: `Welcome to Pixel Arena, ${user.name}` });
  }),
);

/** POST /api/auth/login — one login for customers and admins; role decides access. */
router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await UserModel.findOne({ email: body.email.toLowerCase() }).select(
      "+passwordHash",
    );

    // Same message for unknown email and wrong password, so the endpoint
    // never reveals which emails have accounts.
    if (!user || !(await user.comparePassword(body.password))) {
      throw new ApiError(401, "Email or password is incorrect");
    }

    const safeUser = publicUser(user);
    issueAuthCookie(res, safeUser);
    res.json({ user: safeUser, message: `Welcome back, ${user.name}` });
  }),
);

/** POST /api/auth/logout */
router.post("/logout", requireAuth, (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: "You have been logged out" });
});

/** GET /api/auth/me — who is signed in (used by the frontend on page load). */
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.user!.id).lean();
    if (!user) throw new ApiError(401, "Your session has expired. Please log in again");
    res.json({ user: publicUser(user) });
  }),
);

export default router;
