import { c as clientExports, j as jsxRuntimeExports, r as reactExports } from "./chunks/client-ByuPk0yN.js";
const PROVIDER_MODELS = {
  google: [
    { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", description: "1M token context" },
    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", description: "Fast and efficient" },
    { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite", description: "Optimized for speed" }
  ]
};
function SettingsPage() {
  const [settings, setSettings] = reactExports.useState({
    provider: "google",
    apiKey: "",
    model: "gemini-2.5-pro",
    toolMode: "tool-router",
    composioApiKey: ""
  });
  const [saved, setSaved] = reactExports.useState(false);
  const [showApiKey, setShowApiKey] = reactExports.useState(false);
  const [showComposioKey, setShowComposioKey] = reactExports.useState(false);
  reactExports.useEffect(() => {
    chrome.storage.local.get(["atlasSettings"], (result) => {
      if (result.atlasSettings) {
        setSettings(result.atlasSettings);
      }
    });
  }, []);
  const handleSave = () => {
    chrome.storage.local.set({ atlasSettings: settings }, () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 3e3);
      chrome.runtime.sendMessage({ type: "SETTINGS_UPDATED" }, () => {
        if (chrome.runtime.lastError) {
          console.log("Sidebar not active, but settings saved");
        }
      });
    });
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "settings-container", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "settings-header", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { children: "Settings" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "Configure your AI provider and preferences" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "settings-content", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-group", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "AI Provider" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "provider-info", children: /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "Google Gemini" }) })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-group", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "Model" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "select",
          {
            value: settings.model,
            onChange: (e) => setSettings({ ...settings, model: e.target.value }),
            className: "model-select",
            children: PROVIDER_MODELS[settings.provider].map((model) => /* @__PURE__ */ jsxRuntimeExports.jsxs("option", { value: model.id, children: [
              model.name,
              " - ",
              model.description
            ] }, model.id))
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-group", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "Composio API Key" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "api-key-input-wrapper", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: showComposioKey ? "text" : "password",
              value: settings.composioApiKey || "",
              onChange: (e) => setSettings({ ...settings, composioApiKey: e.target.value }),
              placeholder: "Enter your Composio API key (optional)",
              className: "api-key-input"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              type: "button",
              className: "toggle-visibility",
              onClick: () => setShowComposioKey(!showComposioKey),
              children: showComposioKey ? "👁️" : "👁️‍🗨️"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "help-text", children: [
          "Enable Composio Tool Router for access to 500+ app integrations. Get your key from",
          " ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("a", { href: "https://app.composio.dev/settings", target: "_blank", rel: "noopener noreferrer", children: "Composio Dashboard" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-group", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "Google API Key" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "api-key-input-wrapper", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: showApiKey ? "text" : "password",
              value: settings.apiKey,
              onChange: (e) => setSettings({ ...settings, apiKey: e.target.value }),
              placeholder: "Enter your Google API key",
              className: "api-key-input"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              type: "button",
              className: "toggle-visibility",
              onClick: () => setShowApiKey(!showApiKey),
              children: showApiKey ? "👁️" : "👁️‍🗨️"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "help-text", children: [
          "Get your API key from:",
          " ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("a", { href: "https://aistudio.google.com/app/apikey", target: "_blank", rel: "noopener noreferrer", children: "Google AI Studio" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: `save-button ${saved ? "saved" : ""}`,
          onClick: handleSave,
          disabled: !settings.apiKey,
          children: saved ? "✓ Saved!" : "Save Settings"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "feature-cards", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "feature-card", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "feature-icon", children: "◉" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { children: "Browser Tools" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "Click the Browser Tools button (◉) to enable Gemini 2.5 Computer Use for direct browser automation with screenshots" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "feature-card", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "feature-icon", children: "🔧" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { children: "Tool Router" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "Add Composio API key to access 500+ integrations (Gmail, Slack, GitHub, etc.) via AI SDK" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "info-box", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { children: "🔒 Privacy & Security" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "Your API keys are stored locally in your browser and only sent to the respective AI providers. Never shared with third parties." })
      ] })
    ] })
  ] });
}
const container = document.getElementById("root");
const root = clientExports.createRoot(container);
root.render(/* @__PURE__ */ jsxRuntimeExports.jsx(SettingsPage, {}));
