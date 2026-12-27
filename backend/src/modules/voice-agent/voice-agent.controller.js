const SARVAM_RUNTIME_URL = "https://apps.sarvam.ai/api/app-runtime";

export const getVoiceAgentUrl = async (req, res) => {
  try {
    const { orgId, workspaceId, appId } = req.params;

    if (!orgId || !workspaceId || !appId) {
      return res.status(400).json({
        success: false,
        message: "Invalid Voice Agent configuration.",
      });
    }

    const apiKey = process.env.SARVAM_VOICE_AGENT_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: "Voice Agent API key is not configured.",
      });
    }

    const upstreamUrl = new URL(
      `${SARVAM_RUNTIME_URL}/orgs/${encodeURIComponent(orgId)}/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/url`,
    );

    const { interaction_type, version } = req.query;

    if (interaction_type) {
      upstreamUrl.searchParams.set("interaction_type", interaction_type);
    }

    if (version) {
      upstreamUrl.searchParams.set("version", version);
    }

    const response = await fetch(upstreamUrl, {
      method: "GET",
      headers: {
        "X-API-Key": apiKey,
      },
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      const errorText = await response.text();

      console.error("Sarvam Voice Agent API Error:", {
        status: response.status,
        error: errorText,
      });

      return res.status(502).json({
        success: false,
        message: "Failed to initialize Sarvam Voice Agent.",
      });
    }

    const data = await response.json();

    if (typeof data.url !== "string" || typeof data.reference_id !== "string") {
      return res.status(502).json({
        success: false,
        message: "Invalid response received from Sarvam.",
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error("Voice Agent URL Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to initialize Voice Agent.",
    });
  }
};
