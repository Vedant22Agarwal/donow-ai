
import jwt from "jsonwebtoken";

export const COOKIE_NAME = "donow_token";

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// Same options for setting and clearing the cookie
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite:
    process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
});

export const setAuthCookie = (res, userId) => {
  const token = jwt.sign(
    { userId: userId.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: MAX_AGE_MS,
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
};

export const verifyToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET);

