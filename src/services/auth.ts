import type { NextFunction, Request, Response } from "express";
import { getBearerToken, isBearerAuthorized } from "../utils/env";

/**
 * Protect HTTP MCP endpoints only when the operator configured a bearer token.
 * stdio never passes through Express and remains intentionally unauthenticated.
 */
export function requireBearerToken(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // CORS preflight is not an MCP request and cannot include Authorization.
  if (req.method === "OPTIONS" || !getBearerToken()) {
    next();
    return;
  }

  if (!isBearerAuthorized(req.get("authorization"))) {
    res.set("WWW-Authenticate", "Bearer");
    res.status(401).send("Unauthorized");
    return;
  }

  next();
}
