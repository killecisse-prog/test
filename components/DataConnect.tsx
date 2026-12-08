import React, { useState, useEffect } from 'react';
import { DailyMetric } from '../types';

interface DataConnectProps {
  sheetUrl: string;
  onDataLoaded: (data: DailyMetric[], categories: string[]) => void;
}

const DataConnect: React.FC<DataConnectProps> = ({ sheetUrl, onDataLoaded }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    fetchSheetData(sheetUrl);
  }, [sheetUrl]);

  const parseCSV = (csvText: string) => {
    try {
      const lines = csvText.split('\n').map(l => l.trim()).filter(l => l);
      if (lines.length < 2) throw new Error("Insufficient data.");

      const parseLine = (line: string) => {
        const res = [];
        let current = '';
        let inQuote = false;
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuote = !inQuote;
          } else if (char === ',' && !inQuote) {
            res.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        res.push(current.trim());
        return res;
      };

      const formatDateFrench = (dateStr: string) => {
        const parts = dateStr.split('/');
        if (parts.length === 3) {
          let day = parseInt(parts[0], 10);
          let month = parseInt(parts[1], 10);
          let year = parseInt(parts[2], 10);
          
          // We expect the 1st of the month. If day is not 1 but month is 1, they are probably swapped (e.g. 3/1/2026 instead of 1/3/2026).
          if (day !== 1 && month === 1) {
            const temp = day;
            day = month;
            month = temp;
          }
          
          if (year < 100) {
            year += 2000;
          }
          
          if (month >= 1 && month <= 12) {
            const date = new Date(year, month - 1, day);
            const formatted = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
            return formatted.charAt(0).toUpperCase() + formatted.slice(1);
          }
        }
        return dateStr;
      };

      const headers = parseLine(lines[0]);
      const validIndices: number[] = [];
      const dates: string[] = [];
      
      for (let i = 1; i < headers.length; i++) {
        const rawHeader = headers[i].replace(/"/g, '').trim();
        if (rawHeader !== '') {
          validIndices.push(i);
          dates.push(formatDateFrench(rawHeader));
        }
      }
      
      const parsedData: DailyMetric[] = dates.map(date => ({ date }));
      const categories: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const rowCells = parseLine(lines[i]);
        const category = rowCells[0].replace(/"/g, '');
        
        if (!category || category.toLowerCase() === 'total' || category.toLowerCase() === '') continue;
        
        categories.push(category);

        for (let j = 0; j < validIndices.length; j++) {
           const originalIndex = validIndices[j];
           let rawVal = rowCells[originalIndex];
           if (!rawVal) {
              parsedData[j][category] = 0;
              continue;
           }

           let isNegative = false;
           if (rawVal.includes('(') && rawVal.includes(')')) {
             isNegative = true;
             rawVal = rawVal.replace(/[()]/g, '');
           }
           
           let cleanValue = rawVal.replace(/["$,\s€]/g, '');
           let numValue = parseFloat(cleanValue);
           if (isNaN(numValue)) numValue = 0;
           if (isNegative) numValue = -Math.abs(numValue);

           parsedData[j][category] = numValue;
        }
      }

      if (categories.length === 0) throw new Error("No valid categories found.");
      return { parsedData, categories };
    } catch (err: any) {
      throw err;
    }
  };

  const fetchSheetData = async (url: string) => {
    setIsLoading(true);
    setError(null);
    setIsConnected(false);

    try {
      // Smart Conversion to Visualization API URL
      const idMatch = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
      const gidMatch = url.match(/[#&?]gid=([0-9]+)/);

      if (!idMatch) throw new Error("Invalid Sheet URL");

      const id = idMatch[1];
      const gid = gidMatch ? gidMatch[1] : '0';
      const fetchUrl = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}`;

      const response = await fetch(fetchUrl);
      if (!response.ok) throw new Error("Failed to fetch sheet.");

      const csvText = await response.text();
      
      if (csvText.trim().toLowerCase().startsWith('<!doctype html')) {
        throw new Error("Access denied. Sheet must be public or 'Anyone with link'.");
      }

      const { parsedData, categories } = parseCSV(csvText);
      onDataLoaded(parsedData, categories);
      setIsConnected(true);
      
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to load data.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm animate-pulse flex items-center gap-3">
         <div className="h-5 w-5 bg-slate-200 rounded-full"></div>
         <div className="h-4 bg-slate-200 rounded w-48"></div>
      </div>
    );
  }

  if (error) {
     return (
        <div className="bg-red-50 p-4 rounded-lg border border-red-100 text-red-700 text-sm">
           <strong>Error loading sheet:</strong> {error}
        </div>
     );
  }

  return (
    <div className="bg-white p-3 rounded-lg border border-pink-100 shadow-sm flex items-center justify-between">
       <div className="flex items-center gap-2">
         <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
         <span className="text-sm font-medium text-slate-700">Live Connection Active</span>
       </div>
       <a href={sheetUrl} target="_blank" rel="noreferrer" className="text-xs text-[#EC008C] hover:underline">
          View Source Sheet
       </a>
    </div>
  );
};

export default DataConnect;