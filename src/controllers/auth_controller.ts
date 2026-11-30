import bcrypt from "bcryptjs";
import type { Request, Response, NextFunction } from "express";
import { AdminSession, AdminUser } from "../models/index.js";
import { hash_session_token } from "../utils/index.js";
import { send_error } from "../middleware/error.js";
import { access_cookie_options, clear_cookie_options, config, refresh_cookie_options } from "../config/env.js";
import { sign_access_token, sign_refresh_token, verify_refresh_token } from "../utils/auth_tokens.js";

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const admin = await AdminUser.findOne({ email });
    if (!admin || !(await bcrypt.compare(password, admin.password_hash)))
      return send_error(res, 401, "Invalid email or password");
    const refresh_token = sign_refresh_token(admin._id.toString());
    const now = new Date();
    await AdminSession.create({
      token_hash: hash_session_token(refresh_token),
      admin_user_id: admin._id,
      last_active: now,
      expires_at: new Date(now.getTime() + config.refresh_token_ttl_ms),
    });
    res.cookie("lant_access_token", sign_access_token(admin._id.toString()), access_cookie_options);
    res.cookie("lant_refresh_token", refresh_token, refresh_cookie_options);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const refresh_token = req.cookies?.lant_refresh_token as string | undefined;
    if (refresh_token) await AdminSession.deleteOne({ token_hash: hash_session_token(refresh_token) });
    res.clearCookie("lant_access_token", clear_cookie_options);
    res.clearCookie("lant_refresh_token", clear_cookie_options);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refresh_token = req.cookies?.lant_refresh_token as string | undefined;
    if (!refresh_token) return send_error(res, 401, "Authentication required");
    const payload = verify_refresh_token(refresh_token);
    const session = await AdminSession.findOne({
      token_hash: hash_session_token(refresh_token),
      admin_user_id: payload.sub,
      expires_at: { $gt: new Date() },
    });
    if (!session) return send_error(res, 401, "Authentication required");
    const next_refresh_token = sign_refresh_token(payload.sub);
    session.token_hash = hash_session_token(next_refresh_token);
    session.last_active = new Date();
    session.expires_at = new Date(Date.now() + config.refresh_token_ttl_ms);
    await session.save();
    res.cookie("lant_access_token", sign_access_token(payload.sub), access_cookie_options);
    res.cookie("lant_refresh_token", next_refresh_token, refresh_cookie_options);
    res.json({ ok: true });
  } catch (error) {
    res.clearCookie("lant_access_token", clear_cookie_options);
    res.clearCookie("lant_refresh_token", clear_cookie_options);
    return send_error(res, 401, "Authentication required");
  }
}
