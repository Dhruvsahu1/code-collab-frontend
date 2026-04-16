import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useProjectStore, useAuthStore } from '../store';
import { commentAPI } from '../services/api';

export default function CommentsPanel() {
  const { currentFile, currentProject } = useProjectStore();
  const { user } = useAuthStore();
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (currentFile?.id) {
      loadComments();
    }
  }, [currentFile?.id]);

  const loadComments = async () => {
    setIsLoading(true);
    try {
      const response = await commentAPI.getByFile(currentFile.id);
      setComments(response.data || []);
    } catch (error) {
      console.error('Failed to load comments');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    if (!currentProject?.projectId) {
      toast.error('No project selected');
      return;
    }

    try {
      const response = await commentAPI.create({
        projectId: currentProject.projectId,
        fileId: currentFile.id,
        content: newComment,
        authorId: user?.id || 1,
      });
      console.log('Comment created:', response);
      setNewComment('');
      loadComments();
      toast.success('Comment added');
    } catch (error) {
      console.error('Error adding comment:', error.response || error);
      toast.error(error.response?.data?.message || 'Failed to add comment');
    }
  };

  const handleResolve = async (id) => {
    try {
      await commentAPI.resolve(id);
      loadComments();
    } catch (error) {
      toast.error('Failed to resolve comment');
    }
  };

  const handleDelete = async (id) => {
    try {
      await commentAPI.delete(id);
      loadComments();
      toast.success('Comment deleted');
    } catch (error) {
      toast.error('Failed to delete comment');
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-surface-border">
        <h3 className="text-sm font-semibold text-white">Comments</h3>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!currentFile ? (
          <p className="text-zinc-500 text-sm text-center py-8">
            Select a file to view comments
          </p>
        ) : isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 bg-surface-hover rounded-lg animate-pulse" />
            ))}
          </div>
        ) : comments.length === 0 ? (
          <p className="text-zinc-500 text-sm text-center py-8">
            No comments yet. Start a discussion!
          </p>
        ) : (
          comments.map((comment) => (
            <motion.div
              key={comment.commentId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-3 rounded-lg ${
                comment.resolved ? 'bg-green-500/10 border border-green-500/30' : 'bg-surface-hover'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <span className="text-sm font-medium text-white">
                  {comment.authorId || 'User'}
                </span>
                {comment.resolved ? (
                  <span className="text-xs text-green-400">✓ Resolved</span>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleResolve(comment.commentId)}
                      className="text-xs text-zinc-500 hover:text-green-400"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => handleDelete(comment.commentId)}
                      className="text-xs text-zinc-500 hover:text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
              <p className="text-sm text-zinc-300">{comment.content}</p>
              <div className="text-xs text-zinc-500 mt-2">
                {new Date(comment.createdAt).toLocaleString()}
              </div>
            </motion.div>
          ))
        )}
      </div>

      {currentFile && (
        <form onSubmit={handleAddComment} className="p-4 border-t border-surface-border">
          <div className="flex gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 px-3 py-2 bg-surface-darker border border-surface-border rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-accent-cyan"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-accent-cyan text-white rounded-lg text-sm font-medium hover:bg-cyan-400 transition-colors"
            >
              Add
            </button>
          </div>
        </form>
      )}
    </div>
  );
}