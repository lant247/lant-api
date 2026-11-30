import type { NextFunction, Request, Response } from "express";
import { clear_cookie_options } from "../config/env.js";
import { verify_access_token } from "../utils/auth_tokens.js";
import { send_error } from "./error.js";

declare global {
  namespace Express {
    interface Request {
      admin_user_id?: string;
    }
  }
}

export async function require_admin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.lant_access_token as string | undefined;
    if (!token) {
      res.clearCookie("lant_access_token", clear_cookie_options);
      return send_error(res, 401, "Authentication required");
    }
    const payload = verify_access_token(token);
    req.admin_user_id = payload.sub;
    next();
  } catch (error) {
    res.clearCookie("lant_access_token", clear_cookie_options);
    return send_error(res, 401, "Authentication required");
  }
}
