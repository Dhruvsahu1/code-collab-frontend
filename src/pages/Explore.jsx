import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useProjectStore } from '../store';
import { projectAPI } from '../services/api';
import Sidebar from '../components/Sidebar';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const item = {
  hidden: { y: 20, opacity: 0 },
  show: { y: 0, opacity: 1 },
};

const languages = ['all', 'javascript', 'typescript', 'python', 'java', 'go', 'rust'];

export default function Explore() {
  const { projects, fetchPublicProjects, isLoading } = useProjectStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('all');

  useEffect(() => {
    fetchPublicProjects();
  }, [fetchPublicProjects]);

  const filteredProjects = projects.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLang = selectedLanguage === 'all' || p.language === selectedLanguage;
    return matchesSearch && matchesLang;
  });

  return (
    <div className="min-h-screen bg-surface-dark flex">
      <Sidebar />
      
      <main className="flex-1 ml-64 p-8">
        <motion.div
          initial="hidden"
          animate="show"
          variants={container}
          className="max-w-6xl mx-auto"
        >
          <motion.div variants={item} className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">Explore</h1>
            <p className="text-zinc-400">Discover public projects from the community</p>
          </motion.div>

          <motion.div variants={item} className="flex flex-col md:flex-row gap-4 mb-8">
            <div className="flex-1 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects..."
                className="w-full px-6 py-4 bg-surface-card border border-surface-border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-accent-cyan transition-colors pl-12"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">🔍</span>
            </div>
            
            <div className="flex gap-2">
              {languages.map((lang) => (
                <button
                  key={lang}
                  onClick={() => setSelectedLanguage(lang)}
                  className={`px-4 py-2 rounded-lg text-sm capitalize transition-colors ${
                    selectedLanguage === lang
                      ? 'bg-accent-cyan/20 text-accent-cyan'
                      : 'bg-surface-card text-zinc-400 hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div variants={item}>
            {isLoading ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-64 bg-surface-card rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="text-center py-20">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-xl font-semibold text-white mb-2">No projects found</h3>
                <p className="text-zinc-400">Try adjusting your search</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProjects.map((project, index) => (
                  <motion.div
                    key={project.id}
                    variants={item}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Link
                      to={`/editor/${project.projectId}`}
                      className="block h-full glass-card rounded-xl p-6 hover:border-accent-cyan/30 transition-all duration-300 group"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent-violet/20 to-accent-rose/20 flex items-center justify-center text-2xl">
                          {project.language === 'javascript' ? '🟨' : 
                           project.language === 'python' ? '🐍' :
                           project.language === 'java' ? '☕' :
                           project.language === 'typescript' ? '🔷' : '📄'}
                        </div>
                        <span className="text-xs px-2 py-1 bg-green-500/20 text-green-400 rounded-lg">
                          {project.language}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-accent-cyan transition-colors">
                        {project.name}
                      </h3>
                      <p className="text-zinc-400 text-sm line-clamp-2 mb-4">
                        {project.description || 'No description'}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-zinc-500">
                        <span>👤 {project.ownerName || 'Anonymous'}</span>
                        <span>⭐ {project.stars || 0}</span>
                        <span>📅 {new Date(project.createdAt).toLocaleDateString()}</span>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      </main>
    </div>
  );
}