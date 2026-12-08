import React, { useState, useEffect, useMemo } from 'react';
import { SHEET_URL_BASCULE, SHEET_URL_CLEARANCE } from '../constants';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

const CHART_COLORS = [
  '#f9cb9c', '#b6d7a8', '#3c78d8', '#ef4444', '#14b8a6', '#8b5cf6', '#f59e0b', '#10b981', '#6366f1', '#ec4899'
];

interface BasculeData {
  brand_name: string;
  volume: number;
  value: number;
  main_european_sector: string;
  transfer_order_modification_date: string;
}

interface ClearanceData {
  brand_name: string;
  volume: number;
  value: number;
  main_european_sector: string;
  date_entree: string;
}

export default function BasculeClearancePage() {
  const [basculeData, setBasculeData] = useState<BasculeData[]>([]);
  const [clearanceData, setClearanceData] = useState<ClearanceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch Bascule
        const basculeId = '1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w';
        const basculeRes = await fetch(`https://docs.google.com/spreadsheets/d/${basculeId}/export?format=csv&gid=0`);
        const basculeText = await basculeRes.text();
        
        // Fetch Clearance
        const clearanceRes = await fetch(`https://docs.google.com/spreadsheets/d/${basculeId}/export?format=csv&gid=1719365755`);
        const clearanceText = await clearanceRes.text();

        const parseCSV = (csv: string) => {
          const lines = csv.split('\n').filter(line => line.trim() !== '');
          if (lines.length === 0) return [];
          const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
          
          return lines.slice(1).map(line => {
            // Handle quotes in CSV
            const values = [];
            let inQuotes = false;
            let currentValue = '';
            for (let i = 0; i < line.length; i++) {
              const char = line[i];
              if (char === '"') {
                inQuotes = !inQuotes;
              } else if (char === ',' && !inQuotes) {
                values.push(currentValue);
                currentValue = '';
              } else {
                currentValue += char;
              }
            }
            values.push(currentValue);
            
            const obj: any = {};
            headers.forEach((header, i) => {
              obj[header] = values[i]?.trim() || '';
            });
            return obj;
          });
        };

        const parsedBascule = parseCSV(basculeText).map(row => ({
          brand_name: row['brand_name'] || 'Unknown',
          volume: parseFloat(row['volume']) || 0,
          value: parseFloat(row['value']) || 0,
          main_european_sector: row['main_european_sector'] || 'Unknown',
          transfer_order_modification_date: row['transfer_order_modification_date'] || ''
        }));

        const parsedClearance = parseCSV(clearanceText).map(row => ({
          brand_name: row['brand_name'] || 'Unknown',
          volume: parseFloat(row['sum of volume']) || 0,
          value: parseFloat(row['sum of value']) || 0,
          main_european_sector: row['main_european_sector'] || 'Unknown',
          date_entree: row['date entree'] || ''
        }));

        setBasculeData(parsedBascule);
        setClearanceData(parsedClearance);
      } catch (err) {
        console.error(err);
        setError('Failed to load data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Process data for charts
  const topBrandsVolume = useMemo(() => {
    // Combine both or just one? The prompt says "un graph qui me donne le top 10 marques en volume pour l'année 2026"
    // Let's combine both where year is 2026, or just use bascule since it has 2026 dates.
    // Actually, let's combine both.
    const brandVolumes: Record<string, number> = {};
    
    basculeData.forEach(d => {
      if (d.transfer_order_modification_date.includes('2026')) {
        brandVolumes[d.brand_name] = (brandVolumes[d.brand_name] || 0) + Math.abs(d.volume);
      }
    });

    clearanceData.forEach(d => {
      if (d.date_entree.includes('2026')) {
        brandVolumes[d.brand_name] = (brandVolumes[d.brand_name] || 0) + Math.abs(d.volume);
      }
    });

    return Object.entries(brandVolumes)
      .map(([name, volume]) => ({ name, volume }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 10);
  }, [basculeData, clearanceData]);

  const topSectors = useMemo(() => {
    const sectorValues: Record<string, number> = {};
    
    basculeData.forEach(d => {
      sectorValues[d.main_european_sector] = (sectorValues[d.main_european_sector] || 0) + Math.abs(d.volume);
    });

    clearanceData.forEach(d => {
      sectorValues[d.main_european_sector] = (sectorValues[d.main_european_sector] || 0) + Math.abs(d.volume);
    });

    return Object.entries(sectorValues)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5); // Top 5 sectors for pie chart
  }, [basculeData, clearanceData]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#EC008C]"></div>
        <span className="ml-3 text-slate-500">Chargement des données...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 text-red-600 p-4 rounded-md">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8" id="export-charts-container">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top 10 Brands Bar Chart */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800 mb-6 border-b border-slate-100 pb-4">
            Top 10 Marques en Volume (2026)
          </h3>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topBrandsVolume} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 12, fill: '#475569' }} 
                  width={100}
                />
                <Tooltip 
                  formatter={(value: number) => new Intl.NumberFormat('fr-FR').format(value)}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="volume" fill="#EC008C" radius={[0, 4, 4, 0]}>
                  {topBrandsVolume.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Sectors Pie Chart */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800 mb-6 border-b border-slate-100 pb-4">
            Top Main European Sector (Volume)
          </h3>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={topSectors}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={130}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {topSectors.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value: number) => new Intl.NumberFormat('fr-FR').format(value)}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
