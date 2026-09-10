import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { sendError } from "../utils/api";

export type AuthenticatedRequest = Request & {
  userId?: string;
};

function jwtSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET must be configured");
  }
  return secret;
}

export function createToken(userId: string): string {
  return jwt.sign({ userId }, jwtSecret(), { expiresIn: "7d" });
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    sendError(res, 401, "Authentication is required");
    return;
  }

  try {
    const payload = jwt.verify(token, jwtSecret());
    if (typeof payload !== "object" || typeof payload.userId !== "string") {
      sendError(res, 401, "Invalid authentication token");
      return;
    }
    req.userId = payload.userId;
    next();
  } catch {
    sendError(res, 401, "Invalid or expired authentication token");
  }
}

export function userId(req: AuthenticatedRequest): string {
  if (!req.userId) {
    throw new Error("Authenticated user ID is missing");
  }
  return req.userId;
}