import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config.js";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>
  ) {
    super(message);
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.fields ? { fields: err.fields } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "root";
      if (!fields[key]) fields[key] = issue.message;
    }
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Please check the highlighted fields.",
      fields,
    });
    return;
  }

  // Express refuses some requests itself, such as an address it cannot decode or a body that is too large
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ code: "BAD_REQUEST", message: "This request could not be understood." });
    return;
  }

  logger.error({ err }, "Unhandled API error");
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred.",
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}
