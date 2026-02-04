const RCAFinding = ({ finding, index }) => {
  return (
    <div className="border-l-4 border-signal-red pl-4">
      <div className="flex items-start justify-between mb-2 flex-wrap gap-2">
        <h3 className="font-chivo font-bold text-lg text-signal-red">
          {finding.category}
        </h3>
        <span className={`severity-badge ${
          finding.confidence === 'HIGH' ? 'severity-ERROR' : 
          finding.confidence === 'MEDIUM' ? 'severity-WARN' : 'severity-INFO'
        }`}>
          {finding.confidence}
        </span>
      </div>
      <p className="text-sm text-gray-300 font-mono mb-2">
        {finding.description}
      </p>
      {finding.recommendation && (
        <p className="text-xs text-neon-green font-mono mt-2">
          → {finding.recommendation}
        </p>
      )}
      <p className="text-xs text-gray-500 font-mono mt-2">
        Evidence: {finding.evidence_count} occurrence(s) at lines: {finding.evidence_lines.join(', ')}
      </p>
    </div>
  );
};

export default RCAFinding;