import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Upload, FileText, Terminal, Activity } from 'lucide-react';
import { toast } from 'sonner';
import Particles from '../components/Particles';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const navigate = useNavigate();

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      f => f.name.endsWith('.log') || f.name.endsWith('.txt')
    );
    
    if (droppedFiles.length > 0) {
      setFiles(prev => [...prev, ...droppedFiles]);
      toast.success(`${droppedFiles.length} file(s) added`);
    } else {
      toast.error('Only .log and .txt files are supported');
    }
  }, []);

  const handleFileInput = (e) => {
    const selectedFiles = Array.from(e.target.files).filter(
      f => f.name.endsWith('.log') || f.name.endsWith('.txt')
    );
    
    if (selectedFiles.length > 0) {
      setFiles(prev => [...prev, ...selectedFiles]);
      toast.success(`${selectedFiles.length} file(s) added`);
    } else {
      toast.error('Only .log and .txt files are supported');
    }
  };

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const analyzeFiles = async () => {
    if (files.length === 0) {
      toast.error('Please select at least one log file');
      return;
    }

    setUploading(true);
    
    try {
      if (files.length === 1) {
        const formData = new FormData();
        formData.append('file', files[0]);
        
        const response = await axios.post(`${API}/upload`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        toast.success('Analysis complete!');
        navigate(`/analysis/${response.data.analysis_id}`);
      } else {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        
        const response = await axios.post(`${API}/upload-batch`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        toast.success(`${response.data.count} file(s) analyzed!`);
        navigate(`/analysis/${response.data.analyses[0].analysis_id}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Analysis failed: ' + (error.response?.data?.detail || error.message));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen relative" data-testid="dashboard">
      <Particles />
      
      <div className="container mx-auto px-4 py-12 relative z-10">
        <header className="mb-16 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Terminal className="w-12 h-12 text-neon-green" data-testid="terminal-icon" />
            <h1 className="text-4xl md:text-6xl font-black tracking-tighter uppercase font-chivo text-glow" data-testid="app-title">
              C++ LOG ANALYZER
            </h1>
          </div>
          <p className="text-base md:text-lg text-gray-400 font-mono tracking-wide" data-testid="app-subtitle">
            Advanced Root Cause Analysis Engine for Production Debugging
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
          <div className="stat-card stat-total" data-testid="feature-card-parse">
            <Activity className="w-8 h-8 text-neon-green mb-3" />
            <h3 className="font-chivo font-bold text-lg mb-2">PARSE & CATEGORIZE</h3>
            <p className="text-sm text-gray-400 font-mono">Classify INFO/WARN/ERROR, extract timestamps & modules</p>
          </div>
          
          <div className="stat-card stat-warn" data-testid="feature-card-rca">
            <Terminal className="w-8 h-8 text-cyber-yellow mb-3" />
            <h3 className="font-chivo font-bold text-lg mb-2">RCA ENGINE</h3>
            <p className="text-sm text-gray-400 font-mono">Detect segfaults, memory leaks, deadlocks & more</p>
          </div>
          
          <div className="stat-card stat-info" data-testid="feature-card-export">
            <FileText className="w-8 h-8 text-neon-blue mb-3" />
            <h3 className="font-chivo font-bold text-lg mb-2">EXPORT & BATCH</h3>
            <p className="text-sm text-gray-400 font-mono">Process multiple files, export JSON reports</p>
          </div>
        </div>

        <div className="terminal-card p-8 max-w-4xl mx-auto" data-testid="upload-section">
          <div
            className={`upload-zone p-12 text-center ${dragActive ? 'drag-over' : ''}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => document.getElementById('file-input').click()}
            data-testid="upload-zone"
          >
            <Upload className="w-16 h-16 text-neon-green mx-auto mb-4" />
            <h2 className="font-chivo font-bold text-2xl mb-2">DROP LOG FILES HERE</h2>
            <p className="text-gray-400 font-mono text-sm mb-4">or click to browse</p>
            <p className="text-gray-500 font-mono text-xs">Supported formats: .log, .txt</p>
            <input
              id="file-input"
              type="file"
              multiple
              accept=".log,.txt"
              onChange={handleFileInput}
              className="hidden"
              data-testid="file-input"
            />
          </div>

          {files.length > 0 && (
            <div className="mt-6" data-testid="file-list">
              <h3 className="font-chivo font-bold text-lg mb-3 flex items-center gap-2">
                <FileText className="w-5 h-5 text-neon-green" />
                QUEUED FILES ({files.length})
              </h3>
              <div className="space-y-2">
                {files.map((file, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-charcoal border border-gray-800" data-testid={`file-item-${index}`}>
                    <span className="font-mono text-sm text-gray-300">{file.name}</span>
                    <button
                      onClick={() => removeFile(index)}
                      className="text-signal-red hover:text-red-400 font-mono text-xs uppercase"
                      data-testid={`remove-file-${index}`}
                    >
                      REMOVE
                    </button>
                  </div>
                ))}
              </div>

              <button
                onClick={analyzeFiles}
                disabled={uploading}
                className="btn-terminal-primary w-full mt-6 py-3 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="analyze-button"
              >
                {uploading ? 'ANALYZING...' : 'START ANALYSIS'}
              </button>
            </div>
          )}
        </div>

        <footer className="mt-16 text-center">
          <p className="text-gray-600 font-mono text-xs" data-testid="footer-text">
            RETRO-FUTURISM TERMINAL PRO • C++ RCA ENGINE v1.0
          </p>
        </footer>
      </div>
    </div>
  );
};

export default Dashboard;