import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { config } from "../config/env.js";

export function send_error(res: Response, status: number, error: string): void {
  res.status(status).json({ error });
}

export function is_duplicate_error(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === 11000,
  );
}

function error_status(error: unknown): number {
  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  )
    return 400;
  if (is_duplicate_error(error)) return 409;
  if (error instanceof SyntaxError && "body" in error) return 400;
  return 500;
}

function safe_error_message(error: unknown, status: number): string {
  if (status === 400)
    return error instanceof mongoose.Error.CastError
      ? "Invalid resource identifier"
      : "Request validation failed";
  if (status === 409) return "Resource already exists";
  if (!config.is_production && error instanceof Error && error.message)
    return sanitize_message(error.message);
  return "Internal server error";
}

function sanitize_message(message: string): string {
  return message
    .replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, "[database connection redacted]")
    .replace(
      /(password|token|secret|authorization)\s*[:=]\s*[^\s,;]+/gi,
      "$1=[redacted]",
    );
}

function log_error(error: unknown, status: number): void {
  if (config.is_production) {
    console.error({
      error_type: error instanceof Error ? error.name : "UnknownError",
      status,
    });
    return;
  }
  console.error({
    error_type: error instanceof Error ? error.name : "UnknownError",
    status,
    stack: error instanceof Error ? error.stack : undefined,
  });
}

export function not_found_handler(req: Request, res: Response): void {
  send_error(
    res,
    404,
    config.is_production
      ? "Resource not found"
      : `Route not found: ${req.method} ${req.path}`,
  );
}

export function error_handler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const status = error_status(error);
  log_error(error, status);
  if (!res.headersSent)
    send_error(res, status, safe_error_message(error, status));
}
