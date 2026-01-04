async function getOrCreateUserId() {
  try {
    const stored = await chrome.storage.local.get("extensionUserId");
    if (stored.extensionUserId) {
      return stored.extensionUserId;
    }
    const newUserId = `atlas-${crypto.randomUUID()}`;
    await chrome.storage.local.set({ extensionUserId: newUserId });
    console.log("Generated new unique extension user ID:", newUserId);
    return newUserId;
  } catch (error) {
    console.error("Error generating user ID, falling back to timestamp-based ID:", error);
    return `atlas-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }
}
async function initializeComposioToolRouter(apiKey, useUserId) {
  try {
    const userId = useUserId || await getOrCreateUserId();
    const response = await fetch("https://backend.composio.dev/api/v3/labs/tool_router/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey
      },
      body: JSON.stringify({ user_id: userId })
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to create Composio session: ${response.status} ${errorText}`);
    }
    const session = await response.json();
    const sessionExpiresAt = Date.now() + 24 * 60 * 60 * 1e3;
    return {
      sessionId: session.session_id,
      chatSessionMcpUrl: session.chat_session_mcp_url,
      toolRouterMcpUrl: session.tool_router_instance_mcp_url,
      expiresAt: sessionExpiresAt,
      createdAt: Date.now()
    };
  } catch (error) {
    console.error("Error initializing Composio Tool Router:", error);
    throw error;
  }
}
export {
  getOrCreateUserId,
  initializeComposioToolRouter
};
