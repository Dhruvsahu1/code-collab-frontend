import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import CodeEditor from '@monaco-editor/react';
import toast from 'react-hot-toast';
import { useProjectStore, useEditorStore, useExecutionStore } from '../store';
import { projectAPI, fileAPI, executionAPI } from '../services/api';
import FileExplorer from '../components/FileExplorer';
import OutputPanel from '../components/OutputPanel';
import CollaborationPanel from '../components/CollaborationPanel';
import CommentsPanel from '../components/CommentsPanel';
import ChatPanel from '../components/chat/ChatPanel';

function ResizeHandle({ direction = 'horizontal', onResize }) {
  const startPos = useRef(0);
  const startSize = useRef(0);
  
  const handleMouseDown = (e) => {
    e.preventDefault();
    startPos.current = direction === 'horizontal' ? e.clientX : e.clientY;
    startSize.current = onResize?.() || 200;
    
    const handleMouseMove = (e) => {
      const currentPos = direction === 'horizontal' ? e.clientX : e.clientY;
      const delta = currentPos - startPos.current;
      const newSize = Math.max(150, Math.min(startSize.current + delta, 500));
      onResize?.(newSize);
    };
    
    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };
  
  return (
    <div
      className={`resize-handle ${direction === 'horizontal' ? 'w-1 cursor-col-resize hover:bg-accent-cyan/50' : 'h-1 cursor-row-resize'} bg-transparent hover:bg-accent-cyan/30 transition-colors`}
      onMouseDown={handleMouseDown}
    />
  );
}

function ResizablePanel({ children, defaultWidth = 250, minWidth = 150, maxWidth = 500, onResize }) {
  const [width, setWidth] = useState(defaultWidth);
  const handleResize = useCallback((newWidth) => {
    const clamped = Math.max(minWidth, Math.min(newWidth, maxWidth));
    setWidth(clamped);
    onResize?.(clamped);
  }, [minWidth, maxWidth, onResize]);
  
  return (
    <div className="flex" style={{ width }}>
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
      <ResizeHandle onResize={handleResize} />
    </div>
  );
}

export default function EditorPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [showFiles, setShowFiles] = useState(true);
  const [showOutput, setShowOutput] = useState(true);
  const [showCollab, setShowCollab] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showChat, setShowChat] = useState(false);
  
  // Panel widths for resizing
  const [filePanelWidth, setFilePanelWidth] = useState(220);
  const [outputPanelWidth, setOutputPanelWidth] = useState(280);
  const [chatPanelWidth, setChatPanelWidth] = useState(280);
  const [commentPanelWidth, setCommentPanelWidth] = useState(280);
  
  const { currentProject, setCurrentProject, setCurrentFile } = useProjectStore();
  const { code, setCode, language, setLanguage, isDirty, markClean, setCursorPosition } = useEditorStore();
  const { setOutput, setRunning, setCurrentJob } = useExecutionStore();

  useEffect(() => {
    const loadProject = async () => {
      try {
        const response = await projectAPI.getById(projectId);
        setCurrentProject(response.data);
      } catch (error) {
        console.error('Failed to load project:', error);
        toast.error('Failed to load project: ' + (error.response?.data?.message || error.message));
      }
    };
    loadProject();
  }, [projectId, setCurrentProject]);

  const handleFileSelect = async (file) => {
    const currentFile = useProjectStore.getState().currentFile;
    if (currentFile && isDirty) {
      try {
        await fileAPI.updateContent(currentFile.fileId, { content: code });
      } catch (error) {
        console.error('Failed to save file:', error);
      }
    }
    
    try {
      const response = await fileAPI.getContent(file.fileId);
      setCode(response.data.content || '');
      setCurrentFile(file);
      const fileLanguage = getLanguageFromFileName(file.name);
      setLanguage(fileLanguage);
      markClean();
    } catch (error) {
      console.error('Failed to load file content:', error);
    }
  };

  const handleCodeChange = (value) => {
    setCode(value || '');
  };

  const handleRunCode = async () => {
    const file = useProjectStore.getState().currentFile;
    if (!file) {
      toast.error('Select a file first');
      return;
    }

    setRunning(true);
    setOutput('Running...\n');

    try {
      const response = await executionAPI.run({
        userId: useProjectStore.getState().currentProject?.ownerId,
        fileId: file.fileId,
        language: language,
        code: code,
      });
      
      const job = response.data;
      setCurrentJob(job);
      
      const outputText = job.output || job.error || '(No output)';
      setOutput(`Job ID: ${job.jobId}\nStatus: ${job.status}\nLanguage: ${job.language}\n\nOutput:\n${outputText}`);
      setRunning(false);
    } catch (error) {
      setOutput(`Error: ${error.message}`);
      setRunning(false);
    }
  };

  const getLanguage = (lang) => {
    const map = {
      javascript: 'javascript',
      typescript: 'typescript',
      python: 'python',
      java: 'java',
      cpp: 'cpp',
      go: 'go',
      rust: 'rust',
      html: 'html',
      css: 'css',
    };
    return map[lang] || 'plaintext';
  };

  const getLanguageFromFileName = (fileName) => {
    if (!fileName) return 'javascript';
    const ext = fileName.split('.').pop()?.toLowerCase();
    const extMap = {
      js: 'javascript',
      jsx: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      py: 'python',
      java: 'java',
      cpp: 'cpp',
      c: 'c',
      go: 'go',
      rs: 'rust',
      html: 'html',
      css: 'css',
      json: 'json',
      md: 'markdown',
      rb: 'ruby',
      php: 'php',
      cs: 'csharp',
      swift: 'swift',
      kt: 'kotlin',
    };
    return extMap[ext] || 'javascript';
  };

  return (
    <div className="h-screen bg-surface-dark flex flex-col">
      {/* Header */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="h-14 bg-surface-darker border-b border-surface-border flex items-center px-4 shrink-0"
      >
        <button
          onClick={() => navigate('/dashboard')}
          className="text-zinc-400 hover:text-white transition-colors mr-4"
        >
          ←
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold text-white">
            {currentProject?.name || 'Loading...'}
          </h1>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFiles(!showFiles)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              showFiles ? 'bg-accent-cyan/20 text-accent-cyan' : 'text-zinc-400 hover:text-white'
            }`}
          >
            📁 Files
          </button>
          <button
            onClick={() => setShowOutput(!showOutput)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              showOutput ? 'bg-accent-cyan/20 text-accent-cyan' : 'text-zinc-400 hover:text-white'
            }`}
          >
            ▶️ Output
          </button>
          <button
            onClick={() => setShowComments(!showComments)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              showComments ? 'bg-accent-cyan/20 text-accent-cyan' : 'text-zinc-400 hover:text-white'
            }`}
          >
            💬 Comments
          </button>
          <button
            onClick={() => setShowChat(!showChat)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              showChat ? 'bg-accent-cyan/20 text-accent-cyan' : 'text-zinc-400 hover:text-white'
            }`}
          >
            💭 Chat
          </button>
          <button
            onClick={() => setShowCollab(!showCollab)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              showCollab ? 'bg-accent-cyan/20 text-accent-cyan' : 'text-zinc-400 hover:text-white'
            }`}
          >
            👥 Collab
          </button>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleRunCode}
            className="ml-4 px-4 py-1.5 bg-accent-cyan text-surface-dark rounded-lg text-sm font-semibold"
          >
            ▶ Run
          </motion.button>
        </div>
      </motion.header>

      {/* Main Content - Resizable Panels */}
      <div className="flex-1 flex overflow-hidden">
        {/* File Explorer */}
        <AnimatePresence>
          {showFiles && (
            <ResizablePanel 
              defaultWidth={filePanelWidth} 
              minWidth={150} 
              maxWidth={400}
              onResize={setFilePanelWidth}
            >
              <FileExplorer onFileSelect={handleFileSelect} />
            </ResizablePanel>
          )}
        </AnimatePresence>

        {/* Editor - Takes remaining space */}
        <div className="flex-1 relative min-w-[300px]">
          <CodeEditor
            height="100%"
            language={getLanguage(language)}
            theme="vs-dark"
            value={code}
            onChange={handleCodeChange}
            onMount={(editor) => {
              editor.onDidChangeCursorPosition((e) => {
                setCursorPosition({
                  line: e.position.lineNumber,
                  column: e.position.column,
                });
              });
            }}
            options={{
              fontSize: 14,
              fontFamily: 'JetBrains Mono, monospace',
              minimap: { enabled: true },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: 'on',
              lineNumbers: 'on',
              renderWhitespace: 'selection',
              cursorBlinking: 'smooth',
              cursorSmoothCaretAnimation: 'on',
              smoothScrolling: true,
            }}
          />
          
          {/* Status Bar */}
          <div className="absolute bottom-0 left-0 right-0 h-6 bg-surface-card border-t border-surface-border flex items-center px-4 text-xs text-zinc-500">
            <span>{language.toUpperCase()}</span>
            <span className="mx-4">Ln {useEditorStore.getState().cursorPosition.line}, Col {useEditorStore.getState().cursorPosition.column}</span>
            <span className="ml-auto">{isDirty ? '●' : ''} Saved</span>
          </div>
        </div>

        {/* Output Panel */}
        <AnimatePresence>
          {showOutput && (
            <ResizablePanel 
              defaultWidth={outputPanelWidth} 
              minWidth={180} 
              maxWidth={500}
              onResize={setOutputPanelWidth}
            >
              <OutputPanel />
            </ResizablePanel>
          )}
        </AnimatePresence>

        {/* Comments Panel */}
        <AnimatePresence>
          {showComments && (
            <ResizablePanel 
              defaultWidth={commentPanelWidth} 
              minWidth={180} 
              maxWidth={450}
              onResize={setCommentPanelWidth}
            >
              <CommentsPanel />
            </ResizablePanel>
          )}
        </AnimatePresence>

        {/* Chat Panel */}
        <AnimatePresence>
          {showChat && (
            <ResizablePanel 
              defaultWidth={chatPanelWidth} 
              minWidth={180} 
              maxWidth={450}
              onResize={setChatPanelWidth}
            >
              <ChatPanel projectId={parseInt(projectId)} />
            </ResizablePanel>
          )}
        </AnimatePresence>

        {/* Collaboration Panel - Fixed width */}
        <AnimatePresence>
          {showCollab && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="bg-surface-darker border-l border-surface-border overflow-hidden"
            >
              <CollaborationPanel />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}