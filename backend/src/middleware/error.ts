import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ApiError } from "../utils/http";

/** 404 for unmatched API routes, in the standard error shape. */
export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ error: { message: "Route not found" } });
}

/**
 * Central error handler. Every error leaves the API as
 * { error: { message, details? } } so the frontend popups can rely on it.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: { message: err.message, ...(err.details ? { details: err.details } : {}) },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        message: err.issues[0]?.message ?? "Invalid request",
        details: err.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  // MongoDB duplicate key (e.g. email already registered, booking code clash).
  if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
    res.status(409).json({ error: { message: "That record already exists" } });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { message: "Something went wrong. Please try again" } });
}
