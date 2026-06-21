import React, { useState, useEffect, useRef } from 'react';
import { useAuth, AuthProvider } from './context/AuthContext';
import './App.css';
import { 
  Sparkles, 
  Trash2, 
  Copy, 
  Check, 
  RotateCcw, 
  ChevronRight, 
  ChevronLeft, 
  LogOut, 
  History, 
  CornerDownLeft, 
  Maximize2,
  Minimize2
} from 'lucide-react';

function Dashboard() {
  const { user, logout, apiCall, showToast } = useAuth();
  const [originalPrompt, setOriginalPrompt] = useState('');
  const [optimizedPrompt, setOptimizedPrompt] = useState('');
  const [history, setHistory] = useState([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [targetModel, setTargetModel] = useState('General');
  const [temperature, setTemperature] = useState(0.2);

  // Load user prompt history on start
  const fetchHistory = async () => {
    try {
      const res = await apiCall('/prompts/history');
      if (res.success) {
        setHistory(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch history:', err.message);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Handle Optimization request
  const handleOptimize = async (e) => {
    e.preventDefault();
    if (!originalPrompt.trim()) {
      showToast('Please enter a prompt to optimize.', 'error');
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiCall('/prompts/optimize', {
        method: 'POST',
        body: JSON.stringify({ originalPrompt, targetModel, temperature }),
      });
      if (res.success) {
        setOptimizedPrompt(res.data.simplifiedPrompt);
        setActiveHistoryId(res.data._id);
        fetchHistory(); // Refresh sidebar list
        showToast('Prompt optimized successfully!');
      }
    } catch (err) {
      showToast(err.message || 'Failed to optimize prompt.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Select historical prompt
  const selectHistoryItem = (item) => {
    setOriginalPrompt(item.originalPrompt);
    setOptimizedPrompt(item.simplifiedPrompt);
    setActiveHistoryId(item._id);
    setTargetModel(item.targetModel || 'General');
    setTemperature(item.temperature !== undefined ? item.temperature : 0.2);
    showToast('Loaded prompt from history');
  };

  // Delete historical prompt
  const deleteHistoryItem = async (e, id) => {
    e.stopPropagation();
    try {
      const res = await apiCall(`/prompts/${id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        setHistory(history.filter(item => item._id !== id));
        if (activeHistoryId === id) {
          setActiveHistoryId(null);
          setOptimizedPrompt('');
        }
        showToast('History item removed');
      }
    } catch (err) {
      showToast('Failed to delete history item.', 'error');
    }
  };

  // Copy to Clipboard
  const handleCopyToClipboard = async () => {
    if (!optimizedPrompt) return;
    try {
      await navigator.clipboard.writeText(optimizedPrompt);
      setIsCopied(true);
      showToast('Optimized prompt copied to clipboard!');
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      showToast('Failed to copy text.', 'error');
    }
  };

  // Reset Input and Output
  const handleReset = () => {
    setOriginalPrompt('');
    setOptimizedPrompt('');
    setActiveHistoryId(null);
    setTargetModel('General');
    setTemperature(0.2);
    showToast('Dashboard reset');
  };

  // Clean Markdown formatter helper
  const formatMarkdownOutput = (text) => {
    if (!text) return null;
    return text.split('\n').map((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('### Task') || trimmed.startsWith('**Task**')) {
        return <h3 key={idx} className="markdown-h3">🎯 Task</h3>;
      } else if (trimmed.startsWith('### Context') || trimmed.startsWith('**Context**')) {
        return <h3 key={idx} className="markdown-h3">💡 Context</h3>;
      } else if (trimmed.startsWith('### Constraints') || trimmed.startsWith('**Constraints**')) {
        return <h3 key={idx} className="markdown-h3">🚫 Constraints</h3>;
      } else if (trimmed.startsWith('### Output Format') || trimmed.startsWith('**Output Format**')) {
        return <h3 key={idx} className="markdown-h3">📄 Output Format</h3>;
      } else if (trimmed.startsWith('- ')) {
        return <li key={idx} className="markdown-li">{line.replace(/^- /, '')}</li>;
      } else if (trimmed.startsWith('*Note:') || trimmed.startsWith('*Optimized')) {
        return <p key={idx} className="markdown-note">{line}</p>;
      } else if (trimmed === '') {
        return <div key={idx} className="markdown-space" />;
      } else {
        return <p key={idx} className="markdown-p">{line}</p>;
      }
    });
  };

  const getRelativeTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 6000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="dashboard-container">
      {/* Sidebar Panel */}
      <aside className={`sidebar glass-panel ${isSidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <div className="logo-section">
            <History size={18} className="sidebar-icon" />
            <h3>History</h3>
          </div>
          <button className="sidebar-toggle" onClick={() => setIsSidebarOpen(false)}>
            <ChevronLeft size={16} />
          </button>
        </div>

        <div className="history-list">
          {history.length === 0 ? (
            <div className="empty-history">
              <p>No optimization history yet.</p>
              <span className="sub">Your optimized prompts will appear here.</span>
            </div>
          ) : (
            history.map((item) => (
              <div 
                key={item._id} 
                className={`history-card ${activeHistoryId === item._id ? 'active' : ''}`}
                onClick={() => selectHistoryItem(item)}
              >
                <div className="history-info">
                  <div className="history-card-header">
                    <p className="prompt-preview">{item.originalPrompt}</p>
                    {item.targetModel && (
                      <span className={`history-model-badge model-${item.targetModel.toLowerCase()}`}>
                        {item.targetModel}
                      </span>
                    )}
                  </div>
                  <span className="timestamp">{getRelativeTime(item.createdAt)}</span>
                </div>
                <button 
                  className="delete-item-btn" 
                  onClick={(e) => deleteHistoryItem(e, item._id)}
                  title="Remove from history"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Panel Content Area */}
      <main className="main-content">
        {/* Navigation Header */}
        <header className="main-header glass-panel">
          <div className="header-left">
            {!isSidebarOpen && (
              <button className="toggle-open-btn btn-secondary" onClick={() => setIsSidebarOpen(true)}>
                <History size={16} />
                <span>History</span>
              </button>
            )}
            <div className="app-logo">
              <Sparkles size={20} className="logo-sparkle" />
              <h1>Prompt<span className="text-glow-purple">Easy</span></h1>
              <span className="badge">v1.0 MVP</span>
            </div>
          </div>
          
          <div className="header-right">
            <div className="user-profile">
              <span className="welcome-txt">Hello, <span className="user-name">{user.name}</span></span>
              <button onClick={logout} className="logout-btn" title="Logout">
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Workspace Panels */}
        <div className="workspace">
          <div className="workspace-grid">
            {/* Input Card */}
            <div className="card glass-panel input-card">
              <div className="card-header">
                <h2>Paste Original Prompt</h2>
                <span className="char-count">{originalPrompt.length} chars</span>
              </div>
              
              <div className="card-body">
                <textarea
                  placeholder="Paste your long, messy, redundant, or confusing prompt here... e.g.
'Please can you write me a python code that parses a csv because I have a file and I want to read the column headers but please make it really simple and make sure to use pandas library and keep it under 50 lines. Thank you!'"
                  value={originalPrompt}
                  onChange={(e) => setOriginalPrompt(e.target.value)}
                />
              </div>

              {/* Optimization Settings Panel */}
              <div className="optimization-settings">
                <div className="settings-header">
                  <h3>Optimization Settings</h3>
                </div>
                <div className="settings-grid">
                  <div className="setting-group">
                    <label htmlFor="target-model-select">Target Model</label>
                    <select
                      id="target-model-select"
                      value={targetModel}
                      onChange={(e) => setTargetModel(e.target.value)}
                      className="settings-select"
                    >
                      <option value="General">General (Balanced)</option>
                      <option value="ChatGPT">ChatGPT (Persona & Markdown)</option>
                      <option value="Claude">Claude (XML & Detail)</option>
                      <option value="Gemini">Gemini (Structured & Concise)</option>
                    </select>
                  </div>
                  <div className="setting-group">
                    <div className="label-val-row">
                      <label htmlFor="temp-slider">Creativity (Temp)</label>
                      <span className="setting-val">{temperature.toFixed(1)}</span>
                    </div>
                    <input
                      id="temp-slider"
                      type="range"
                      min="0.0"
                      max="1.0"
                      step="0.1"
                      value={temperature}
                      onChange={(e) => setTemperature(parseFloat(e.target.value))}
                      className="settings-slider"
                    />
                  </div>
                </div>
              </div>

              <div className="card-footer">
                <button 
                  className="btn btn-secondary" 
                  onClick={handleReset}
                  disabled={!originalPrompt && !optimizedPrompt}
                >
                  <RotateCcw size={16} />
                  Reset
                </button>
                
                <button 
                  className="btn btn-primary" 
                  onClick={handleOptimize}
                  disabled={isLoading || !originalPrompt.trim()}
                >
                  {isLoading ? (
                    <>
                      <div className="spinner animate-spin" />
                      Optimizing...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      Optimize Prompt
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Output Card */}
            <div className="card glass-panel output-card">
              <div className="card-header">
                <h2>Optimized Output</h2>
                {optimizedPrompt && (
                  <button 
                    className={`btn copy-btn ${isCopied ? 'btn-success' : 'btn-secondary'}`}
                    onClick={handleCopyToClipboard}
                  >
                    {isCopied ? <Check size={16} /> : <Copy size={16} />}
                    {isCopied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>

              <div className="card-body output-body">
                {isLoading ? (
                  <div className="output-loader">
                    <Sparkles size={32} className="logo-sparkle animate-pulse" />
                    <p className="animate-pulse">Parsing and restructuring your prompt...</p>
                  </div>
                ) : optimizedPrompt ? (
                  <>
                    <div className="prompt-meta-info">
                      <span className={`model-badge model-${targetModel.toLowerCase()}`}>
                        Target: {targetModel}
                      </span>
                      <span className="temp-badge">
                        Temp: {temperature.toFixed(1)}
                      </span>
                    </div>
                    <div className="markdown-content">
                      {formatMarkdownOutput(optimizedPrompt)}
                    </div>
                  </>
                ) : (
                  <div className="output-placeholder">
                    <Sparkles size={40} className="placeholder-icon" />
                    <h3>Your simplified prompt will appear here</h3>
                    <p>Enter your messy prompt on the left and click 'Optimize Prompt' to transform it.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function AuthPortal() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  

  
  

  

  // Submit credentials login/register
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password || (!isLogin && !name)) return;
    
    setIsSubmitting(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      console.error('Credentials Authentication failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card glass-panel">
        <div className="auth-brand">
          <Sparkles size={32} className="logo-sparkle" />
          <h1>Prompt<span className="text-glow-purple">Easy</span></h1>
          <p>Clean, structured, and effective AI prompts in one click.</p>
        </div>

        <div className="auth-tabs">
          <button 
            type="button" 
            className={`auth-tab ${isLogin ? 'active' : ''}`}
            onClick={() => setIsLogin(true)}
          >
            Login
          </button>
          <button 
            type="button" 
            className={`auth-tab ${!isLogin ? 'active' : ''}`}
            onClick={() => setIsLogin(false)}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="form-group">
              <label>Full Name</label>
              <input 
                type="text" 
                placeholder="John Doe" 
                value={name} 
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}
          <div className="form-group">
            <label>Email Address</label>
            <input 
              type="email" 
              placeholder="you@example.com" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary auth-submit-btn" 
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <div className="spinner animate-spin" />
            ) : isLogin ? (
              'Sign In'
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        
      </div>
    </div>
  );
}

function MainLayout() {
  const { user, loading, toastMsg } = useAuth();

  if (loading) {
    return (
      <div className="app-loader">
        <Sparkles size={40} className="logo-sparkle animate-pulse" />
        <h2 className="animate-pulse">Loading PromptEasy...</h2>
      </div>
    );
  }

  return (
    <>
      {/* Toast Notification */}
      {toastMsg && (
        <div className={`toast show ${toastMsg.type === 'error' ? 'error' : 'success'}`}>
          <div className="toast-bullet" />
          <span>{toastMsg.text}</span>
        </div>
      )}
      
      {user ? <Dashboard /> : <AuthPortal />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainLayout />
    </AuthProvider>
  );
}
