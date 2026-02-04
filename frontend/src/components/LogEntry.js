const LogEntry = ({ log, index }) => {
  return (
    <div className="log-line flex items-start gap-2 md:gap-4 flex-wrap">
      <span className="text-gray-600 text-xs w-12 flex-shrink-0">{log.line_number}</span>
      <span className={`severity-badge severity-${log.severity} flex-shrink-0`}>{log.severity}</span>
      {log.timestamp && <span className="text-gray-500 text-xs w-20 flex-shrink-0">{log.timestamp}</span>}
      {log.module && <span className="text-neon-blue text-xs flex-shrink-0">[{log.module}]</span>}
      <span className="text-sm flex-1 break-all">{log.content}</span>
    </div>
  );
};

export default LogEntry;