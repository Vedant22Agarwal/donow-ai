
import { COOKIE_NAME, verifyToken } from "../utils/token.js";
import User from "../modules/users/user.model.js";

const protect = async (req, res, next) => {
  try {
    // Read JWT from HTTP-only cookie

    // console.log("Received cookies:", req.cookies);
    // console.log("Received token:", req.cookies?.donow_token);

    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Verify JWT
    const decoded = verifyToken(token);

    // Find authenticated user
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User no longer exists",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    // Database and server faults are not token problems
    if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) {
      console.error("Auth error:", error);

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default protect;