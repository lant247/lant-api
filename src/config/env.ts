export const config = {
  port: Number(process.env.PORT ?? 5000),
  frontend_url: process.env.FRONTEND_URL ?? "https://lant-imports.vercel.app",
  is_production: process.env.NODE_ENV === "production",
  jwt_access_secret:
    process.env.JWT_ACCESS_SECRET ?? "local-access-secret-change-me",
  jwt_refresh_secret:
    process.env.JWT_REFRESH_SECRET ?? "local-refresh-secret-change-me",
  access_token_ttl_seconds: 15 * 60,
  refresh_token_ttl_seconds: 30 * 24 * 60 * 60,
  refresh_token_ttl_ms: 30 * 24 * 60 * 60 * 1000,
};

if (
  config.is_production &&
  (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET)
) {
  throw new Error(
    "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required in production",
  );
}

const auth_cookie_base = {
  httpOnly: true,
  secure: config.is_production,
  sameSite: config.is_production ? ("none" as const) : ("lax" as const),
  path: "/",
};

export const access_cookie_options = {
  ...auth_cookie_base,
  maxAge: config.access_token_ttl_seconds * 1000,
};
export const refresh_cookie_options = {
  ...auth_cookie_base,
  maxAge: config.refresh_token_ttl_ms,
};
export const clear_cookie_options = auth_cookie_base;
