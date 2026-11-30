import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { config } from "../config/env.js";

type TokenType = "access" | "refresh";
type TokenPayload = { sub: string; type: TokenType; token_id: string };

function sign_token(subject: string, type: TokenType, secret: string, expires_in: number): string {
  return jwt.sign(
    { sub: subject, type, token_id: randomUUID() },
    secret,
    { expiresIn: expires_in },
  );
}

export const sign_access_token = (subject: string): string =>
  sign_token(subject, "access", config.jwt_access_secret, config.access_token_ttl_seconds);

export const sign_refresh_token = (subject: string): string =>
  sign_token(subject, "refresh", config.jwt_refresh_secret, config.refresh_token_ttl_seconds);

function verify_token(token: string, type: TokenType, secret: string): TokenPayload {
  const payload = jwt.verify(token, secret);
  if (typeof payload === "string" || payload.type !== type || typeof payload.sub !== "string") {
    throw new Error("Invalid authentication token");
  }
  return payload as TokenPayload;
}

export const verify_access_token = (token: string): TokenPayload =>
  verify_token(token, "access", config.jwt_access_secret);

export const verify_refresh_token = (token: string): TokenPayload =>
  verify_token(token, "refresh", config.jwt_refresh_secret);
