import type { Response } from "express";

export type ApiErrorItem = {
  field: string;
  message: string;
};

export function sendError(
  res: Response,
  status: number,
  message: string,
  errors: ApiErrorItem[] = [],
): void {
  res.status(status).json({
    success: false,
    message,
    errors,
  });
}

export function validationErrors(
  error: { issues: Array<{ path: PropertyKey[]; message: string }> },
): ApiErrorItem[] {
  return error.issues.map((issue) => ({
    field: issue.path.map(String).join(".") || "body",
    message: issue.message,
  }));
}

export function isoDate(value: Date): string {
  return value.toISOString();
}