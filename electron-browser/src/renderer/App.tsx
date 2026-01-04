import { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCall[];
}

interface ToolCall {
  name: string;
  args?: Record<string, any>;
  result?: string;
}

interface Settings {
  geminiApiKey: string;
  composioApiKey: string;
  sidebarWidth: number;
}

function App() {
  const [url, setUrl] = useState('https://www.google.com');
  const [urlInput, setUrlInput] = useState('https://www.google.com');
  const [pageTitle, setPageTitle] = useState('Google');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<Settings>({
    geminiApiKey: '',
    composioApiKey: '',
    sidebarWidth: 400,
  });
  const [browserToolsEnabled, setBrowserToolsEnabled] = useState(true);
  const [status, setStatus] = useState<'ready' | 'loading' | 'error'>('ready');
  const [statusMessage, setStatusMessage] = useState('Ready');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const composioSessionRef = useRef<{ sessionId?: string; expiresAt?: number } | null>(null);

  // Load settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const savedSettings = await window.electronAPI.getSettings();
        setSettings(savedSettings);
        
        if (!savedSettings.geminiApiKey) {
          setShowSettings(true);
        } else if (savedSettings.composioApiKey) {
          // Initialize Composio session
          initComposioSession(savedSettings.composioApiKey);
        }
      } catch (error) {
        console.error('Failed to load settings:', error);
      }
    };
    loadSettings();
  }, []);

  // Setup IPC listeners
  useEffect(() => {
    const unsubUrl = window.electronAPI.onUrlChanged((newUrl) => {
      setUrl(newUrl);
      setUrlInput(newUrl);
    });

    const unsubTitle = window.electronAPI.onTitleChanged((title) => {
      setPageTitle(title);
    });

    const unsubFocus = window.electronAPI.onFocusUrlBar(() => {
      urlInputRef.current?.focus();
      urlInputRef.current?.select();
    });

    const unsubSettings = window.electronAPI.onOpenSettings(() => {
      setShowSettings(true);
    });

    return () => {
      unsubUrl();
      unsubTitle();
      unsubFocus();
      unsubSettings();
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const initComposioSession = async (apiKey: string) => {
    try {
      const result = await window.electronAPI.initComposio(apiKey);
      if (result.success) {
        composioSessionRef.current = {
          sessionId: result.sessionId,
          expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
        };
        console.log('Composio session initialized:', result.sessionId);
      }
    } catch (error) {
      console.error('Failed to initialize Composio:', error);
    }
  };

  const handleNavigate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!urlInput.trim()) return;
    
    setStatus('loading');
    setStatusMessage('Navigating...');
    
    try {
      const result = await window.electronAPI.navigate(urlInput);
      if (result.success) {
        setUrl(result.url || urlInput);
        setStatus('ready');
        setStatusMessage('Ready');
      } else {
        setStatus('error');
        setStatusMessage(result.error || 'Navigation failed');
      }
    } catch (error) {
      setStatus('error');
      setStatusMessage((error as Error).message);
    }
  };

  const handleGoBack = () => window.electronAPI.goBack();
  const handleGoForward = () => window.electronAPI.goForward();
  const handleReload = () => window.electronAPI.reload();

  const executeTool = async (toolName: string, params: Record<string, any>): Promise<any> => {
    console.log(`Executing tool: ${toolName}`, params);
    
    switch (toolName) {
      case 'screenshot':
        return await window.electronAPI.takeScreenshot();
      
      case 'navigate':
        const navResult = await window.electronAPI.navigate(params.url);
        if (navResult.success) {
          setUrlInput(navResult.url || params.url);
        }
        return navResult;
      
      case 'click':
        return await window.electronAPI.browserAction('click', params);
      
      case 'type':
        return await window.electronAPI.browserAction('type', params);
      
      case 'scroll':
        return await window.electronAPI.browserAction('scroll', params);
      
      case 'pressKey':
        return await window.electronAPI.browserAction('pressKey', params);
      
      case 'getPageContext':
        return await window.electronAPI.getPageContext();
      
      case 'hover':
        return await window.electronAPI.browserAction('hover', params);
      
      case 'waitForElement':
        return await window.electronAPI.browserAction('waitForElement', params);
      
      default:
        return { success: false, error: `Unknown tool: ${toolName}` };
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    
    if (!settings.geminiApiKey) {
      setShowSettings(true);
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setStatus('loading');
    setStatusMessage('AI is thinking...');

    abortControllerRef.current = new AbortController();

    try {
      await streamWithGeminiComputerUse([...messages, userMessage]);
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `❌ Error: ${(error as Error).message}`,
        };
        setMessages(prev => [...prev, errorMessage]);
        setStatus('error');
        setStatusMessage((error as Error).message);
      }
    } finally {
      setIsLoading(false);
      if (status !== 'error') {
        setStatus('ready');
        setStatusMessage('Ready');
      }
    }
  };

  const streamWithGeminiComputerUse = async (chatMessages: Message[]) => {
    // Add initial assistant message
    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      toolCalls: [],
    };
    setMessages(prev => [...prev, assistantMessage]);

    // Get initial screenshot
    const screenshot = await executeTool('screenshot', {});
    if (!screenshot?.screenshot) {
      throw new Error('Failed to capture screenshot');
    }

    // Prepare conversation history
    const contents: any[] = [];
    for (const msg of chatMessages) {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
      });
    }

    // Add screenshot to last user message
    const lastUserContent = contents[contents.length - 1];
    if (lastUserContent && lastUserContent.role === 'user') {
      lastUserContent.parts.push({
        inline_data: {
          mime_type: 'image/png',
          data: screenshot.screenshot.split(',')[1],
        },
      });
    }

    const systemInstruction = `You are an AI browser automation assistant. You control a real browser through computer use capabilities.

AVAILABLE ACTIONS (computer_use tool only):
- click / click_at: Click at coordinates (x, y)
- type_text_at: Type text (optionally with press_enter)
- scroll / scroll_down / scroll_up: Scroll the page
- navigate: Navigate to a URL
- wait / wait_5_seconds: Wait for page load

GUIDELINES:
1. NAVIGATION: Use 'navigate' function to go to websites
   Example: navigate({url: "https://www.reddit.com"})

2. INTERACTION: Use coordinates from the screenshot you see
   - Click at coordinates to interact with elements
   - Type text at coordinates to fill forms

3. EFFICIENCY: Complete tasks in the fewest steps possible.

4. ALWAYS explain what you're doing before and after each action.

5. If asked to perform tasks, break them down into steps and execute them.`;

    const maxTurns = 30;
    let responseText = '';

    for (let turn = 0; turn < maxTurns; turn++) {
      if (abortControllerRef.current?.signal.aborted) {
        setMessages(prev => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          if (lastMsg?.role === 'assistant') {
            lastMsg.content += '\n\n🛑 **Stopped by user**';
          }
          return updated;
        });
        return;
      }

      console.log(`Turn ${turn + 1}/${maxTurns}`);

      const requestBody = {
        contents,
        tools: [{
          computer_use: {
            environment: 'ENVIRONMENT_BROWSER',
          },
        }],
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        generationConfig: {
          temperature: 1.0,
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        ],
      };

      const model = 'gemini-2.5-computer-use-preview-10-2025';
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${settings.geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: abortControllerRef.current?.signal,
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      const candidate = data.candidates?.[0];
      
      if (!candidate?.content?.parts) {
        console.log('No content in response, ending loop');
        break;
      }

      let hasToolCalls = false;
      const toolResults: any[] = [];

      for (const part of candidate.content.parts) {
        // Handle text response
        if (part.text) {
          responseText += part.text;
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg?.role === 'assistant') {
              lastMsg.content = responseText;
            }
            return updated;
          });
        }

        // Handle function calls (computer use)
        if (part.functionCall) {
          hasToolCalls = true;
          const functionName = part.functionCall.name;
          const args = part.functionCall.args || {};

          console.log(`Tool call: ${functionName}`, args);
          setStatusMessage(`Executing: ${functionName}`);

          // Update message with tool call
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg?.role === 'assistant') {
              lastMsg.toolCalls = lastMsg.toolCalls || [];
              lastMsg.toolCalls.push({ name: functionName, args });
            }
            return updated;
          });

          // Execute the tool based on function name
          let result: any = { success: false, error: 'Unknown action' };

          try {
            if (functionName === 'click' || functionName === 'click_at') {
              result = await executeTool('click', { 
                x: args.x || args.coordinate?.x, 
                y: args.y || args.coordinate?.y 
              });
            } else if (functionName === 'type_text_at' || functionName === 'type') {
              const text = args.text || args.content || '';
              result = await executeTool('type', { text, selector: args.selector });
              if (args.press_enter) {
                await executeTool('pressKey', { key: 'Enter' });
              }
            } else if (functionName === 'scroll' || functionName === 'scroll_down') {
              result = await executeTool('scroll', { 
                direction: args.direction || 'down', 
                amount: args.amount || args.magnitude || 300 
              });
            } else if (functionName === 'scroll_up') {
              result = await executeTool('scroll', { direction: 'up', amount: 300 });
            } else if (functionName === 'navigate') {
              result = await executeTool('navigate', { url: args.url || args.uri || args.address });
            } else if (functionName === 'wait' || functionName === 'wait_5_seconds') {
              await new Promise(resolve => setTimeout(resolve, args.seconds ? args.seconds * 1000 : 5000));
              result = { success: true, message: 'Waited' };
            } else if (functionName === 'hover') {
              result = await executeTool('hover', { x: args.x, y: args.y });
            }
          } catch (error) {
            result = { success: false, error: (error as Error).message };
          }

          // Take new screenshot after action
          await new Promise(resolve => setTimeout(resolve, 1000));
          const newScreenshot = await executeTool('screenshot', {});

          // Build function response
          const functionResponse: any = {
            name: functionName,
            response: { 
              success: result.success !== false,
              message: result.message || result.error || 'Action completed',
            },
          };

          // Add screenshot to response if available
          if (newScreenshot?.screenshot) {
            toolResults.push({
              function_response: functionResponse,
            });
            toolResults.push({
              inline_data: {
                mime_type: 'image/png',
                data: newScreenshot.screenshot.split(',')[1],
              },
            });
          } else {
            toolResults.push({
              function_response: functionResponse,
            });
          }
        }
      }

      // If there were tool calls, add results to conversation
      if (hasToolCalls && toolResults.length > 0) {
        // Add model's response to contents
        contents.push({
          role: 'model',
          parts: candidate.content.parts,
        });

        // Add tool results
        contents.push({
          role: 'user',
          parts: toolResults,
        });

        continue; // Continue the loop for next turn
      }

      // Check finish reason
      const finishReason = candidate.finishReason;
      if (finishReason === 'STOP' || finishReason === 'END_TURN' || !hasToolCalls) {
        console.log('Conversation complete:', finishReason);
        break;
      }
    }

    setStatusMessage('Ready');
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
    setStatus('ready');
    setStatusMessage('Stopped');
  };

  const newChat = () => {
    setMessages([]);
    setInput('');
  };

  const saveSettings = async () => {
    try {
      await window.electronAPI.saveSettings(settings);
      
      if (settings.composioApiKey) {
        await initComposioSession(settings.composioApiKey);
      }
      
      setShowSettings(false);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      {/* Navigation Bar */}
      <div className="nav-bar" data-testid="nav-bar">
        <div className="nav-buttons">
          <button className="nav-btn" onClick={handleGoBack} title="Back">←</button>
          <button className="nav-btn" onClick={handleGoForward} title="Forward">→</button>
          <button className="nav-btn" onClick={handleReload} title="Reload">⟳</button>
        </div>
        
        <form className="url-bar" onSubmit={handleNavigate}>
          {url.startsWith('https://') && <span className="secure-icon">🔒</span>}
          <input
            ref={urlInputRef}
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Enter URL or search..."
            data-testid="url-input"
          />
        </form>

        <div className="nav-buttons">
          <button className="nav-btn" onClick={() => setShowSettings(true)} title="Settings">⚙️</button>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {/* Browser view is managed by Electron main process */}
        <div className="browser-placeholder" data-testid="browser-view">
          {/* BrowserView renders here via Electron */}
        </div>

        {/* Sidebar */}
        <div className="sidebar" data-testid="sidebar" style={{ width: settings.sidebarWidth }}>
          <div className="sidebar-header">
            <h2>Atlas AI</h2>
            <div className="sidebar-actions">
              <button 
                className="sidebar-btn" 
                onClick={newChat}
                title="New Chat"
              >
                🗑️ Clear
              </button>
              {isLoading && (
                <button 
                  className="sidebar-btn" 
                  onClick={stopGeneration}
                  title="Stop"
                  style={{ background: '#f87171' }}
                >
                  ⏹️ Stop
                </button>
              )}
            </div>
          </div>

          {/* Browser Tools Toggle */}
          <div className="browser-tools-toggle">
            <div
              className={`toggle-switch ${browserToolsEnabled ? 'active' : ''}`}
              onClick={() => setBrowserToolsEnabled(!browserToolsEnabled)}
            />
            <label>Browser Automation</label>
          </div>

          {!browserToolsEnabled && (
            <div className="warning-banner">
              <strong>⚠️ Browser automation disabled</strong>
              Enable to allow AI to control the browser.
            </div>
          )}

          {/* Messages */}
          <div className="chat-messages" data-testid="chat-messages">
            {messages.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🤖</div>
                <h3>Atlas AI Browser</h3>
                <p>
                  Chat with AI to automate your browser. Try "Go to twitter.com and scroll down" or "Search for React tutorials on Google".
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`message ${msg.role}`}
                  data-testid={`message-${msg.role}`}
                >
                  {msg.role === 'assistant' ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                  ) : (
                    msg.content
                  )}
                  
                  {msg.toolCalls?.map((tool, idx) => (
                    <div key={idx} className="tool-call">
                      <span className="tool-name">🔧 {tool.name}</span>
                      {tool.args && (
                        <div className="tool-result">
                          {JSON.stringify(tool.args, null, 2)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
            
            {isLoading && (
              <div className="loading-indicator">
                <div className="loading-dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <span>{statusMessage}</span>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input */}
          <div className="chat-input-container">
            <div className="chat-input-wrapper">
              <textarea
                className="chat-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask AI to control the browser..."
                disabled={isLoading || !browserToolsEnabled}
                rows={1}
                data-testid="chat-input"
              />
              <button
                className="send-btn"
                onClick={sendMessage}
                disabled={isLoading || !input.trim() || !browserToolsEnabled}
                data-testid="send-btn"
              >
                ▶
              </button>
            </div>
          </div>

          {/* Status Bar */}
          <div className="status-bar">
            <div className={`status-indicator ${status}`}></div>
            <span>{statusMessage}</span>
            <span style={{ marginLeft: 'auto' }}>
              {settings.geminiApiKey ? '🔑 Gemini' : '⚠️ No API key'}
              {settings.composioApiKey && ' • 🔧 Composio'}
            </span>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>⚙️ Settings</h2>
            
            <div className="modal-form">
              <div className="form-group">
                <label>Gemini API Key *</label>
                <input
                  type="password"
                  value={settings.geminiApiKey}
                  onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
                  placeholder="Enter your Gemini API key"
                  data-testid="gemini-api-key-input"
                />
                <span className="help-text">
                  Get your key from{' '}
                  <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">
                    Google AI Studio
                  </a>
                </span>
              </div>

              <div className="form-group">
                <label>Composio API Key (Optional)</label>
                <input
                  type="password"
                  value={settings.composioApiKey}
                  onChange={(e) => setSettings({ ...settings, composioApiKey: e.target.value })}
                  placeholder="Enter your Composio API key"
                  data-testid="composio-api-key-input"
                />
                <span className="help-text">
                  Access 500+ app integrations.{' '}
                  <a href="https://app.composio.dev/settings" target="_blank" rel="noopener noreferrer">
                    Get your key
                  </a>
                </span>
              </div>
            </div>

            <div className="modal-actions">
              <button 
                className="modal-btn secondary" 
                onClick={() => setShowSettings(false)}
              >
                Cancel
              </button>
              <button 
                className="modal-btn primary" 
                onClick={saveSettings}
                disabled={!settings.geminiApiKey}
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
