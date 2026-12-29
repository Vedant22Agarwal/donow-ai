import User from "./user.model.js";

export const updatePreferences = async (req, res) => {
  try {
    const { language, timezone } = req.body ?? {};

    const allowedUpdates = {};

    if (language !== undefined) {
      if (typeof language !== "string" || !language.trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid language",
        });
      }

      allowedUpdates["preferences.language"] = language.trim();
    }

    if (timezone !== undefined) {
      if (typeof timezone !== "string" || !timezone.trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid timezone",
        });
      }

      allowedUpdates["preferences.timezone"] = timezone.trim();
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid preferences provided",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: allowedUpdates },
      {
        new: true,
        runValidators: true,
      }
    ).select("name email avatar preferences");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Preferences updated successfully",
      user,
    });
  } catch (error) {
    console.error("Update preferences error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update preferences",
    });
  }
};