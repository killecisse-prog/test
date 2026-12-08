import React, { useState } from 'react';
import { DailyMetric } from '../types';

interface FileUploadProps {
  onDataLoaded: (data: DailyMetric[], categories: string[]) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded }) => {
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      parseCSV(text);
    };
    reader.readAsText(file);
  };

  // Custom parser to handle the specific "Wide" format from the screenshot
  // Row 1: Dates (Headers)
  // Column A: Categories
  const parseCSV = (csvText: string) => {
    try {
      const lines = csvText.split('\n').map(l => l.trim()).filter(l => l);
      if (lines.length < 2) {
        throw new Error("Invalid CSV format: Not enough data.");
      }

      // Split by comma (assuming simple CSV, not handling quoted CSV complexities for this demo)
      // For a production app, use a library like PapaParse.
      const headers = lines[0].split(',').map(h => h.trim());
      // Assuming header[0] is empty or label, and header[1...] are dates
      
      const dates = headers.slice(1);
      const parsedData: DailyMetric[] = dates.map(date => ({ date }));
      const categories: string[] = [];

      // Iterate through rows (Metrics)
      for (let i = 1; i < lines.length; i++) {
        const rowCells = lines[i].split(',');
        const category = rowCells[0].trim();
        
        if (!category || category.toLowerCase() === 'total') continue; // Skip totals or empty rows
        
        categories.push(category);

        // Map values to the corresponding date object
        for (let j = 1; j < rowCells.length; j++) {
           if (j - 1 < parsedData.length) {
             // Remove currency symbols, commas for thousands, spaces
             const cleanValue = rowCells[j].replace(/[$,\s]/g, '');
             const numValue = parseFloat(cleanValue);
             parsedData[j - 1][category] = isNaN(numValue) ? 0 : numValue;
           }
        }
      }

      onDataLoaded(parsedData, categories);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to parse CSV. Ensure it matches the format: Dates in first row, Categories in first column.");
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 mb-6">
      <h3 className="text-lg font-semibold text-slate-800 mb-2">Import Data</h3>
      <p className="text-sm text-slate-500 mb-4">
        Upload a CSV file formatted like your spreadsheet (Dates in the first row, Metrics in the first column).
      </p>
      <div className="flex items-center space-x-4">
        <label className="block">
          <span className="sr-only">Choose file</span>
          <input 
            type="file" 
            accept=".csv"
            onChange={handleFileUpload}
            className="block w-full text-sm text-slate-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-indigo-50 file:text-indigo-700
              hover:file:bg-indigo-100
              cursor-pointer
            "
          />
        </label>
        {error && <span className="text-red-500 text-sm">{error}</span>}
      </div>
    </div>
  );
};

export default FileUpload;
