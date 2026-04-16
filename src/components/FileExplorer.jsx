import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { fileAPI } from '../services/api';
import { useProjectStore } from '../store';

export default function FileExplorer({ onFileSelect }) {
  const { currentProject, currentFile, setCurrentFile } = useProjectStore();
  const [files, setFiles] = useState([]);
  const [expandedFolders, setExpandedFolders] = useState(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [selectedPath, setSelectedPath] = useState('/');
  const [contextMenu, setContextMenu] = useState(null);
  const contextMenuRef = useRef(null);

  useEffect(() => {
    if (currentProject?.projectId) {
      loadFiles();
    }
  }, [currentProject?.projectId]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const loadFiles = async () => {
    if (!currentProject?.projectId) return;
    setIsLoading(true);
    try {
      const response = await fileAPI.getTree(currentProject.projectId);
      setFiles(response.data || []);
    } catch (error) {
      console.error('Failed to load files:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleFolder = (id) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleFileClick = (file) => {
    if (file.isFolder) {
      toggleFolder(file.fileId);
    } else {
      setCurrentFile(file);
      onFileSelect(file);
    }
  };

  const handleContextMenu = (e, file) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      file: file
    });
  };

  const createNewFile = async (fileName, folderPath = '/') => {
    try {
      let finalPath = folderPath;
      if (!finalPath.endsWith('/')) {
        finalPath = finalPath + '/';
      }
      await fileAPI.create({
        name: fileName,
        projectId: currentProject.projectId,
        path: finalPath,
        content: '',
      });
      await loadFiles();
      if (finalPath !== '/') {
        setExpandedFolders((prev) => {
          const next = new Set(prev);
          next.add(finalPath);
          return next;
        });
      }
      toast.success('File created successfully!');
      setShowNewFileModal(false);
    } catch (error) {
      console.error('Create file error:', error);
      toast.error('Failed to create file: ' + (error.response?.data?.message || error.message));
    }
  };

  const createNewFolder = async (folderName, parentPath = '/') => {
    try {
      let finalPath = parentPath;
      if (!finalPath.endsWith('/')) {
        finalPath = finalPath + '/';
      }
      await fileAPI.createFolder({
        name: folderName,
        projectId: currentProject.projectId,
        path: finalPath,
      });
      await loadFiles();
      if (finalPath !== '/') {
        setExpandedFolders((prev) => {
          const next = new Set(prev);
          next.add(finalPath);
          return next;
        });
      }
      toast.success('Folder created successfully!');
      setShowNewFolderModal(false);
    } catch (error) {
      console.error('Create folder error:', error);
      toast.error('Failed to create folder: ' + (error.response?.data?.message || error.message));
    }
  };

  const getFileIcon = (file) => {
    if (file.isFolder) {
      return expandedFolders.has(file.fileId) ? '▼ 📂' : '▶ 📁';
    }
    const ext = file.name?.split('.').pop();
    const icons = {
      js: '🟨', ts: '🔷', jsx: '⚛️', tsx: '⚛️',
      py: '🐍', java: '☕', go: '🐹', rs: '🦀',
      html: '🌐', css: '🎨', json: '📋', md: '📝',
    };
    return icons[ext] || '📄';
  };

  const renderFileTree = (items, depth = 0) => {
    return items?.map((item) => (
      <motion.div
        key={item.fileId}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
      >
        <button
          onClick={() => handleFileClick(item)}
          onContextMenu={(e) => handleContextMenu(e, item)}
          className={`w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-surface-hover transition-colors ${
            currentFile?.fileId === item.fileId ? 'bg-surface-hover border-l-2 border-accent-cyan' : ''
          }`}
          style={{ paddingLeft: `${depth * 12 + 12}px` }}
        >
          <span className="text-base">{getFileIcon(item)}</span>
          <span className="text-sm text-zinc-300 truncate">{item.name}</span>
        </button>
        {item.isFolder && expandedFolders.has(item.fileId) && item.children && (
          <div>{renderFileTree(item.children, depth + 1)}</div>
        )}
      </motion.div>
    ));
  };

  return (
    <div className="h-full flex flex-col relative">
      <div className="p-4 border-b border-surface-border">
        <h3 className="text-sm font-semibold text-white">Files</h3>
      </div>
      
      <div className="flex-1 overflow-y-auto py-2">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 bg-surface-hover rounded animate-pulse" />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="p-4 text-center text-zinc-500 text-sm">
            <p>No files yet</p>
            <button onClick={loadFiles} className="mt-2 text-accent-cyan hover:underline">
              Refresh
            </button>
          </div>
        ) : (
          renderFileTree(files)
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-50 bg-surface-card border border-surface-border rounded-lg shadow-lg py-1 min-w-[150px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {contextMenu.file?.isFolder ? (
            <>
              <button
                onClick={() => {
                  setSelectedPath(contextMenu.file.path);
                  setShowNewFileModal(true);
                  setContextMenu(null);
                }}
                className="w-full px-4 py-2 text-left text-sm text-zinc-300 hover:bg-surface-hover flex items-center gap-2"
              >
                📄 New File
              </button>
              <button
                onClick={() => {
                  setSelectedPath(contextMenu.file.path);
                  setShowNewFolderModal(true);
                  setContextMenu(null);
                }}
                className="w-full px-4 py-2 text-left text-sm text-zinc-300 hover:bg-surface-hover flex items-center gap-2"
              >
                📁 New Folder
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setContextMenu(null);
              }}
              className="w-full px-4 py-2 text-left text-sm text-zinc-300 hover:bg-surface-hover"
            >
              Open
            </button>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="p-3 border-t border-surface-border space-y-2">
        <button
          onClick={() => {
            setSelectedPath('/');
            setShowNewFileModal(true);
          }}
          className="w-full px-3 py-2 text-sm text-zinc-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors flex items-center gap-2"
        >
          <span>📄</span> New File
        </button>
        <button
          onClick={() => {
            setSelectedPath('/');
            setShowNewFolderModal(true);
          }}
          className="w-full px-3 py-2 text-sm text-zinc-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors flex items-center gap-2"
        >
          <span>📁</span> New Folder
        </button>
      </div>

      {/* New File Modal */}
      {showNewFileModal && (
        <ModalFile 
          onClose={() => setShowNewFileModal(false)} 
          onSubmit={createNewFile}
          initialPath={selectedPath}
        />
      )}

      {/* New Folder Modal */}
      {showNewFolderModal && (
        <ModalFolder 
          onClose={() => setShowNewFolderModal(false)} 
          onSubmit={createNewFolder}
          initialPath={selectedPath}
        />
      )}
    </div>
  );
}

function ModalFile({ onClose, onSubmit, initialPath = '/' }) {
  const [fileName, setFileName] = useState('');
  const [path, setPath] = useState(initialPath);
  
  const handleSubmit = (e) => {
    e.preventDefault();
    if (fileName.trim()) {
      onSubmit(fileName.trim(), path);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-xl p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-white mb-4">Create New File</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1">File Name</label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="main.js, index.html, app.py"
              className="w-full px-4 py-2 bg-surface-darker border border-surface-border rounded-lg text-white focus:border-accent-cyan outline-none"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm text-zinc-400 mb-1">Path</label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/src"
              className="w-full px-4 py-2 bg-surface-darker border border-surface-border rounded-lg text-white focus:border-accent-cyan outline-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-surface-border text-zinc-400 rounded-lg hover:bg-surface-hover">Cancel</button>
            <button type="submit" className="flex-1 py-2 bg-accent-cyan text-surface-dark font-semibold rounded-lg hover:opacity-90">Create</button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function ModalFolder({ onClose, onSubmit, initialPath = '/' }) {
  const [folderName, setFolderName] = useState('');
  const [path, setPath] = useState(initialPath);
  
  const handleSubmit = (e) => {
    e.preventDefault();
    if (folderName.trim()) {
      onSubmit(folderName.trim(), path);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-xl p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-white mb-4">Create New Folder</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-1">Folder Name</label>
            <input
              type="text"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="src, utils, components"
              className="w-full px-4 py-2 bg-surface-darker border border-surface-border rounded-lg text-white focus:border-accent-cyan outline-none"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm text-zinc-400 mb-1">Parent Path</label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/"
              className="w-full px-4 py-2 bg-surface-darker border border-surface-border rounded-lg text-white focus:border-accent-cyan outline-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-surface-border text-zinc-400 rounded-lg hover:bg-surface-hover">Cancel</button>
            <button type="submit" className="flex-1 py-2 bg-accent-cyan text-surface-dark font-semibold rounded-lg hover:opacity-90">Create</button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}