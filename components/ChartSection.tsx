import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  LabelList
} from 'recharts';
import { DailyMetric } from '../types';

interface ChartSectionProps {
  data: DailyMetric[];
  activeMetrics: string[];
  colors: string[];
  ecartKey?: string;
  ecartThreshold?: number;
}

const ChartSection: React.FC<ChartSectionProps> = ({ data, activeMetrics, colors, ecartKey, ecartThreshold = 0.05 }) => {

  const formatNumber = (value: number) => 
    new Intl.NumberFormat('fr-FR').format(value);

  const formatCompact = (value: number) => {
    if (value === 0) return '0';
    return (value / 1000000).toFixed(1) + 'M';
  };

  // Custom Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-2 border border-slate-200 shadow-lg rounded-md text-xs z-50">
          <p className="font-semibold text-slate-700 mb-1">{payload[0].payload.name}</p>
          <p className="font-medium text-slate-900">{formatNumber(payload[0].value)}</p>
        </div>
      );
    }
    return null;
  };

  if (data.length === 0) return null;
  if (activeMetrics.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
        <p className="text-slate-400">Sélectionnez des métriques pour afficher les graphiques</p>
      </div>
    );
  }

  return (
    <div id="export-charts-container" className="space-y-8">
      
      {/* Layout: One chart per row */}
      <div className="flex flex-col gap-10">
        
        {data.map((row, idx) => {
          // Prepare data for this specific date
          const dailyData = activeMetrics.map((metric, mIdx) => ({
            name: metric,
            value: (row[metric] as number) || 0,
            color: mIdx === activeMetrics.length - 1 ? '#f9cb9c' : colors[mIdx % colors.length]
          }));

          const ecartValue = ecartKey && row[ecartKey] !== undefined ? Number(row[ecartKey]) : null;
          const isRed = ecartValue !== null && Math.abs(ecartValue) > ecartThreshold;
          const isOrange = ecartValue !== null && !isRed && ecartValue !== 0;

          return (
            <div key={`${row.date}-${idx}`} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                <h3 className="text-lg font-semibold text-slate-800">
                  {row.date}
                </h3>
                {ecartValue !== null && (
                  <div className={`px-3 py-1.5 rounded-full text-sm font-bold ${
                    isRed ? 'bg-red-100 text-red-700' : 
                    isOrange ? 'bg-orange-100 text-orange-700' : 
                    'bg-slate-100 text-slate-700'
                  }`}>
                    Écart : {new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 2 }).format(ecartValue)}
                  </div>
                )}
              </div>
              <div className="h-[600px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData} margin={{ top: 20, right: 5, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" hide />
                    <YAxis 
                       tick={{ fontSize: 10, fill: '#64748b' }} 
                       tickFormatter={(val) => val === 0 ? '0' : `${(val/1000000).toFixed(1)}M`} 
                       axisLine={false}
                       tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{fill: '#f8fafc'}} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {dailyData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                      {/* Data Labels */}
                      <LabelList 
                        dataKey="value" 
                        position="top" 
                        formatter={formatCompact} 
                        style={{ fontSize: '10px', fill: '#475569', fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {/* Mini Legend for this chart to ensure clarity */}
               <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 justify-center border-t border-slate-50 pt-3">
                {dailyData.map((entry, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: entry.color }}></div>
                    <span className="text-[11px] text-slate-600 truncate max-w-[120px]" title={entry.name}>{entry.name}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ChartSection;