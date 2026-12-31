import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env, isProduction } from "../config/env";
import { UserModel, type UserRole } from "../models/User";
import { ApiError, asyncHandler } from "../utils/http";

export const AUTH_COOKIE = "pa_token";
const TOKEN_TTL = "7d";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Cookie attributes, shared by set + clear (they must match or the browser
 * won't clear it). Production is split-site (Vercel frontend, Render backend),
 * so the cookie must be SameSite=None + Secure to be sent cross-site; locally
 * frontend/backend are same-site, so Lax works over plain http.
 */
function authCookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("none" as const) : ("lax" as const),
    path: "/",
  };
}

export function issueAuthCookie(res: Response, user: AuthUser): void {
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: TOKEN_TTL },
  );
  res.cookie(AUTH_COOKIE, token, {
    ...authCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE, authCookieOptions());
}

/**
 * Require a signed-in user. The role is re-read from MongoDB on every request
 * so a demoted/deleted account loses access immediately, not at token expiry.
 */
export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    if (!token) {
      throw new ApiError(401, "Please log in to continue");
    }

    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    } catch {
      throw new ApiError(401, "Your session has expired. Please log in again");
    }

    const user = await UserModel.findById(payload.sub).lean();
    if (!user) {
      throw new ApiError(401, "Your session has expired. Please log in again");
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
    };
    next();
  },
);

/** Require one of the given roles. Use after requireAuth. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, "Please log in to continue"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ApiError(403, "You do not have access to this"));
      return;
    }
    next();
  };
}
