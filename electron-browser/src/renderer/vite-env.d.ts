/// <reference types="vite/client" />

interface Window {
  electronAPI: {
    navigate: (url: string) => Promise<{ success: boolean; url?: string; error?: string }>;
    goBack: () => Promise<void>;
    goForward: () => Promise<void>;
    reload: () => Promise<void>;
    getCurrentUrl: () => Promise<string>;
    getPageTitle: () => Promise<string>;
    takeScreenshot: () => Promise<{ success: boolean; screenshot?: string; error?: string }>;
    executeInBrowser: (code: string) => Promise<{ success: boolean; result?: any; error?: string }>;
    getPageContext: () => Promise<{ success: boolean; context?: any; error?: string }>;
    browserAction: (action: string, params: Record<string, any>) => Promise<{ success: boolean; error?: string; [key: string]: any }>;
    getSettings: () => Promise<{ geminiApiKey: string; composioApiKey: string; sidebarWidth: number }>;
    saveSettings: (settings: { geminiApiKey?: string; composioApiKey?: string; sidebarWidth?: number }) => Promise<{ success: boolean }>;
    initComposio: (apiKey: string) => Promise<{ success: boolean; sessionId?: string; chatSessionMcpUrl?: string; toolRouterMcpUrl?: string; error?: string }>;
    onUrlChanged: (callback: (url: string) => void) => () => void;
    onTitleChanged: (callback: (title: string) => void) => () => void;
    onFocusUrlBar: (callback: () => void) => () => void;
    onOpenSettings: (callback: () => void) => () => void;
  };
}
