import React, { useState } from 'react';
import { DailyMetric } from '../types';
import { generateDataInsights } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';

interface InsightPanelProps {
  data: DailyMetric[];
  activeMetrics: string[];
}

const InsightPanel: React.FC<InsightPanelProps> = ({ data, activeMetrics }) => {
  const [insight, setInsight] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (activeMetrics.length === 0) return;
    setLoading(true);
    const result = await generateDataInsights(data, activeMetrics);
    setInsight(result);
    setLoading(false);
  };

  return (
    <div className="bg-pink-50 rounded-lg p-6 border border-pink-100 h-full">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-pink-900 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
          AI Analyst
        </h3>
        <button
          onClick={handleGenerate}
          disabled={loading || activeMetrics.length === 0}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            loading 
              ? 'bg-pink-200 text-pink-400 cursor-not-allowed' 
              : 'bg-[#EC008C] text-white hover:bg-[#C0006C]'
          }`}
        >
          {loading ? 'Thinking...' : 'Analyze View'}
        </button>
      </div>
      
      <div className="prose prose-sm prose-pink max-w-none text-slate-700 min-h-[150px]">
        {insight ? (
          <ReactMarkdown>{insight}</ReactMarkdown>
        ) : (
          <div className="flex flex-col items-center justify-center h-40 text-pink-300">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            <p className="text-sm">Select metrics and click analyze to generate insights.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InsightPanel;