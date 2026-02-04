import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import AnalysisView from './pages/AnalysisView';
import { Toaster } from '@/components/ui/sonner';

function App() {
  return (
    <div className="App">
      <div className="scanline-overlay" />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/analysis/:analysisId" element={<AnalysisView />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

export default App;