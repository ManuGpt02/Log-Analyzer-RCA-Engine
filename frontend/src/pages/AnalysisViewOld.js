import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Download, Search, Terminal, AlertTriangle, Activity, FileText } from 'lucide-react';
import { toast } from 'sonner';
import RCAFinding from '../components/RCAFinding';
import LogEntry from '../components/LogEntry';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AnalysisView = () => {
  const { analysisId } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [filteredLogs, setFilteredLogs] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await axios.get(`${API}/analysis/${analysisId}`);
        setAnalysis(response.data);
        setLoading(false);
      } catch (error) {
        console.error('Fetch error:', error);
        toast.error('Failed to load analysis');
        setLoading(false);
      }
    };
    loadData();
  }, [analysisId]);

  useEffect(() => {
    if (!analysis) return;
    let filtered = analysis.log_entries;
    if (severityFilter !== 'ALL') {
      filtered = filtered.filter(log => log.severity === severityFilter);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(log => log.content.toLowerCase().includes(term));
    }
    setFilteredLogs(filtered);
  }, [analysis, searchTerm, severityFilter]);

  const exportData = async () => {
    try {
      const response = await axios.get(`${API}/export/${analysisId}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `analysis_${analysisId}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Analysis exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Export failed');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Terminal className="w-16 h-16 text-neon-green mx-auto mb-4 animate-pulse" />
          <p className="font-mono text-neon-green text-glow">ANALYZING LOGS...</p>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-signal-red mx-auto mb-4" />
          <p className="font-mono text-signal-red">ANALYSIS NOT FOUND</p>
          <button onClick={() => navigate('/')} className="btn-terminal mt-4">RETURN TO DASHBOARD</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <header className="mb-8 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/')} className="btn-terminal" data-testid="back-to-dashboard">
              <ArrowLeft className="w-4 h-4 inline mr-2" />
              BACK
            </button>
            <div>
              <h1 className="font-chivo font-bold text-xl md:text-3xl text-glow">{analysis.filename}</h1>
              <p className="text-xs text-gray-500 font-mono">{new Date(analysis.created_at).toLocaleString()}</p>
            </div>
          </div>
          <button onClick={exportData} className="btn-terminal" data-testid="export-button">
            <Download className="w-4 h-4 inline mr-2" />
            EXPORT JSON
          </button>
        </header>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="stat-card stat-total">
            <Activity className="w-6 h-6 text-neon-green mb-2" />
            <div className="text-3xl font-bold font-chivo text-neon-green">{analysis.total_lines}</div>
            <div className="text-xs text-gray-500 font-mono mt-1">TOTAL LINES</div>
          </div>
          <div className="stat-card stat-error">
            <AlertTriangle className="w-6 h-6 text-signal-red mb-2" />
            <div className="text-3xl font-bold font-chivo text-signal-red">{analysis.error_count}</div>
            <div className="text-xs text-gray-500 font-mono mt-1">ERRORS</div>
          </div>
          <div className="stat-card stat-warn">
            <AlertTriangle className="w-6 h-6 text-cyber-yellow mb-2" />
            <div className="text-3xl font-bold font-chivo text-cyber-yellow">{analysis.warn_count}</div>
            <div className="text-xs text-gray-500 font-mono mt-1">WARNINGS</div>
          </div>
          <div className="stat-card stat-info">
            <FileText className="w-6 h-6 text-neon-blue mb-2" />
            <div className="text-3xl font-bold font-chivo text-neon-blue">{analysis.info_count}</div>
            <div className="text-xs text-gray-500 font-mono mt-1">INFO</div>
          </div>
        </div>

        {analysis.rca_findings && analysis.rca_findings.length > 0 && (
          <div className="terminal-card p-6 mb-8">
            <h2 className="font-chivo font-bold text-xl mb-4 flex items-center gap-2">
              <Terminal className="w-6 h-6 text-neon-green" />
              ROOT CAUSE ANALYSIS
            </h2>
            <div className="space-y-6">
              {analysis.rca_findings.map((finding, index) => (
                <RCAFinding key={index} finding={finding} index={index} />
              ))}
            </div>
          </div>
        )}

        {analysis.timeline && analysis.timeline.length > 0 && (
          <div className="terminal-card p-6 mb-8">
            <h2 className="font-chivo font-bold text-xl mb-4 flex items-center gap-2">
              <Activity className="w-6 h-6 text-neon-blue" />
              EVENT TIMELINE
            </h2>
            <div className="space-y-2">
              {analysis.timeline.map((event, index) => (
                <div key={index} className="log-line flex items-start gap-4 flex-wrap">
                  <span className="text-gray-500 text-xs w-20">{event.timestamp}</span>
                  <span className={`severity-badge severity-${event.severity}`}>{event.severity}</span>
                  <span className="text-sm flex-1">{event.content}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="terminal-card p-6">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
            <h2 className="font-chivo font-bold text-xl flex items-center gap-2">
              <FileText className="w-6 h-6 text-neon-green" />
              LOG ENTRIES
            </h2>
            <div className="flex gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder="Search logs..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 bg-charcoal border border-gray-800 text-sm font-mono py-2 px-3 text-white"
                  data-testid="search-input"
                />
              </div>
              <select 
                value={severityFilter} 
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="bg-charcoal border border-gray-800 font-mono text-sm py-2 px-3 text-white"
                data-testid="severity-filter"
              >
                <option value="ALL">ALL</option>
                <option value="ERROR">ERROR</option>
                <option value="WARN">WARN</option>
                <option value="INFO">INFO</option>
              </select>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {filteredLogs.map((log, index) => (
              <LogEntry key={index} log={log} index={index} />
            ))}
          </div>

          {filteredLogs.length === 0 && (
            <div className="text-center py-12 text-gray-500 font-mono">NO MATCHING LOGS FOUND</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalysisView;