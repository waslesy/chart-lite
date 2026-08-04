import process from "node:process";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Get the VIS_REQUEST_SERVER from environment variables.
 */
export function getVisRequestServer() {
  return (
    process.env.VIS_REQUEST_SERVER ||
    "https://antv-studio.alipay.com/api/gpt-vis"
  );
}

/**
 * Get the `SERVICE_ID` from environment variables.
 */
export function getServiceIdentifier() {
  return process.env.SERVICE_ID;
}

/**
 * Get the list of disabled tools from environment variables.
 */
export function getDisabledTools(): string[] {
  const disabledTools = process.env.DISABLED_TOOLS;
  if (!disabledTools || disabledTools === "undefined") {
    return [];
  }
  return disabledTools.split(",");
}

/** Return the optional HTTP bearer token without exposing it to logs. */
export function getBearerToken(): string | undefined {
  const token = process.env.MCP_BEARER_TOKEN;
  return token && token !== "undefined" ? token : undefined;
}

/** Compare fixed-size SHA-256 digests to avoid content-dependent timing. */
export function isBearerAuthorized(authorization?: string): boolean {
  const expected = getBearerToken();
  if (!expected) return true;

  const provided = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const hash = (value: string) =>
    createHash("sha256").update(value, "utf8").digest();

  return timingSafeEqual(hash(provided), hash(expected));
}
