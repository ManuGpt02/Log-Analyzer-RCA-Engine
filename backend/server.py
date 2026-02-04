from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Optional
import uuid
from datetime import datetime, timezone
import re
from collections import Counter, defaultdict

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

class LogEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    line_number: int
    content: str
    severity: str
    timestamp: Optional[str] = None
    module: Optional[str] = None

class RCAFinding(BaseModel):
    model_config = ConfigDict(extra="ignore")
    category: str
    confidence: str
    evidence_count: int
    evidence_lines: List[int]
    description: str
    recommendation: Optional[str] = None

class AnalysisResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    analysis_id: str
    filename: str
    total_lines: int
    info_count: int
    warn_count: int
    error_count: int
    log_entries: List[LogEntry]
    timeline: List[Dict]
    rca_findings: List[RCAFinding]
    patterns: Dict[str, int]
    created_at: str

class LogParser:
    SEVERITY_PATTERNS = [
        (r'\b(ERROR|FATAL|CRIT|CRITICAL)\b', 'ERROR'),
        (r'\b(WARN|WARNING)\b', 'WARN'),
        (r'\b(INFO|DEBUG|TRACE)\b', 'INFO'),
    ]
    
    TIMESTAMP_PATTERNS = [
        r'\[(\d{2}:\d{2}:\d{2})\]',
        r'(\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2})',
        r'(\d{2}/\d{2}/\d{4}\s\d{2}:\d{2}:\d{2})',
    ]
    
    MODULE_PATTERN = r'\[([A-Za-z0-9_]+(?:Service|Module|Manager|Handler|Controller))\]'
    
    def parse_line(self, line: str, line_number: int) -> LogEntry:
        severity = 'INFO'
        for pattern, sev in self.SEVERITY_PATTERNS:
            if re.search(pattern, line, re.IGNORECASE):
                severity = sev
                break
        
        timestamp = None
        for pattern in self.TIMESTAMP_PATTERNS:
            match = re.search(pattern, line)
            if match:
                timestamp = match.group(1)
                break
        
        module = None
        module_match = re.search(self.MODULE_PATTERN, line)
        if module_match:
            module = module_match.group(1)
        
        return LogEntry(
            line_number=line_number,
            content=line.strip(),
            severity=severity,
            timestamp=timestamp,
            module=module
        )

class RCAEngine:
    CPP_ERROR_PATTERNS = [
        {
            'category': 'Segmentation Fault',
            'patterns': [r'segmentation fault', r'SIGSEGV', r'signal 11', r'core dumped'],
            'description': 'Segmentation fault detected - accessing invalid memory location',
            'recommendation': 'Check pointer usage, array bounds, and memory allocations'
        },
        {
            'category': 'Null Pointer Dereference',
            'patterns': [r'null pointer', r'nullptr', r'dereferencing null', r'access violation'],
            'description': 'Null pointer dereference detected',
            'recommendation': 'Validate pointers before dereferencing, use nullptr checks'
        },
        {
            'category': 'Memory Leak',
            'patterns': [r'memory leak', r'heap corruption', r'double free', r'invalid free'],
            'description': 'Memory management issue detected',
            'recommendation': 'Review new/delete pairs, use smart pointers, check for memory leaks with tools like Valgrind'
        },
        {
            'category': 'Deadlock',
            'patterns': [r'deadlock', r'thread.*waiting', r'mutex.*locked', r'resource deadlock'],
            'description': 'Threading/deadlock issue detected',
            'recommendation': 'Review lock acquisition order, avoid nested locks, use lock_guard'
        },
        {
            'category': 'Database Timeout',
            'patterns': [r'db.*timeout', r'database.*timeout', r'connection.*timeout', r'query.*timeout'],
            'description': 'Database connection/query timeout detected',
            'recommendation': 'Check database connectivity, optimize queries, increase timeout values'
        },
        {
            'category': 'Assertion Failure',
            'patterns': [r'assertion.*failed', r'assert.*false', r'assertion.*violation'],
            'description': 'Assertion failure detected',
            'recommendation': 'Review assertion conditions and fix logic errors'
        },
        {
            'category': 'Stack Overflow',
            'patterns': [r'stack overflow', r'stack smashing', r'buffer overflow'],
            'description': 'Stack overflow or buffer overflow detected',
            'recommendation': 'Check recursion depth, reduce local variable sizes, validate buffer operations'
        },
        {
            'category': 'Exception Handling',
            'patterns': [r'uncaught exception', r'unhandled exception', r'exception.*thrown'],
            'description': 'Unhandled exception detected',
            'recommendation': 'Add proper try-catch blocks, handle exceptions appropriately'
        },
    ]
    
    def analyze(self, log_entries: List[LogEntry]) -> List[RCAFinding]:
        findings = []
        
        for error_def in self.CPP_ERROR_PATTERNS:
            evidence_lines = []
            for entry in log_entries:
                if entry.severity == 'ERROR':
                    for pattern in error_def['patterns']:
                        if re.search(pattern, entry.content, re.IGNORECASE):
                            evidence_lines.append(entry.line_number)
                            break
            
            if evidence_lines:
                confidence = 'HIGH' if len(evidence_lines) >= 5 else 'MEDIUM' if len(evidence_lines) >= 2 else 'LOW'
                findings.append(RCAFinding(
                    category=error_def['category'],
                    confidence=confidence,
                    evidence_count=len(evidence_lines),
                    evidence_lines=evidence_lines[:10],
                    description=error_def['description'],
                    recommendation=error_def.get('recommendation')
                ))
        
        return sorted(findings, key=lambda x: x.evidence_count, reverse=True)

class LogAnalyzer:
    def __init__(self):
        self.parser = LogParser()
        self.rca_engine = RCAEngine()
    
    def analyze_file(self, content: str, filename: str) -> AnalysisResult:
        lines = content.split('\n')
        log_entries = []
        
        for i, line in enumerate(lines, 1):
            if line.strip():
                entry = self.parser.parse_line(line, i)
                log_entries.append(entry)
        
        info_count = sum(1 for e in log_entries if e.severity == 'INFO')
        warn_count = sum(1 for e in log_entries if e.severity == 'WARN')
        error_count = sum(1 for e in log_entries if e.severity == 'ERROR')
        
        timeline = self._build_timeline(log_entries)
        rca_findings = self.rca_engine.analyze(log_entries)
        patterns = self._detect_patterns(log_entries)
        
        return AnalysisResult(
            analysis_id=str(uuid.uuid4()),
            filename=filename,
            total_lines=len(log_entries),
            info_count=info_count,
            warn_count=warn_count,
            error_count=error_count,
            log_entries=log_entries,
            timeline=timeline,
            rca_findings=rca_findings,
            patterns=patterns,
            created_at=datetime.now(timezone.utc).isoformat()
        )
    
    def _build_timeline(self, log_entries: List[LogEntry]) -> List[Dict]:
        timeline = []
        for entry in log_entries:
            if entry.severity in ['ERROR', 'WARN'] and entry.timestamp:
                timeline.append({
                    'timestamp': entry.timestamp,
                    'severity': entry.severity,
                    'line_number': entry.line_number,
                    'content': entry.content[:100]
                })
        return timeline[:50]
    
    def _detect_patterns(self, log_entries: List[LogEntry]) -> Dict[str, int]:
        error_messages = [e.content for e in log_entries if e.severity == 'ERROR']
        word_freq = Counter()
        for msg in error_messages:
            words = re.findall(r'\b[A-Z][A-Za-z]+\b', msg)
            word_freq.update(words)
        return dict(word_freq.most_common(10))

analyzer = LogAnalyzer()

@api_router.post("/upload", response_model=AnalysisResult)
async def upload_log(file: UploadFile = File(...)):
    try:
        content = await file.read()
        content_str = content.decode('utf-8', errors='ignore')
        
        result = analyzer.analyze_file(content_str, file.filename)
        
        result_dict = result.model_dump()
        result_dict['created_at'] = result_dict['created_at']
        await db.analyses.insert_one(result_dict)
        
        return result
    except Exception as e:
        logging.error(f"Error processing file: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/upload-batch")
async def upload_batch(files: List[UploadFile] = File(...)):
    try:
        results = []
        for file in files:
            content = await file.read()
            content_str = content.decode('utf-8', errors='ignore')
            result = analyzer.analyze_file(content_str, file.filename)
            
            result_dict = result.model_dump()
            result_dict['created_at'] = result_dict['created_at']
            await db.analyses.insert_one(result_dict)
            
            results.append(result)
        
        return {"count": len(results), "analyses": results}
    except Exception as e:
        logging.error(f"Error processing batch: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/analysis/{analysis_id}", response_model=AnalysisResult)
async def get_analysis(analysis_id: str):
    analysis = await db.analyses.find_one({"analysis_id": analysis_id}, {"_id": 0})
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return analysis

@api_router.get("/analyses", response_model=List[AnalysisResult])
async def get_analyses():
    analyses = await db.analyses.find({}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return analyses

@api_router.get("/export/{analysis_id}")
async def export_analysis(analysis_id: str):
    analysis = await db.analyses.find_one({"analysis_id": analysis_id}, {"_id": 0})
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    return JSONResponse(
        content=analysis,
        headers={
            "Content-Disposition": f"attachment; filename=analysis_{analysis_id}.json"
        }
    )

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()