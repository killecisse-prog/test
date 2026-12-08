import React, { useState, useMemo } from 'react';
import ExcelJS from 'exceljs';
import html2canvas from 'html2canvas';
import { DailyMetric } from './types';
import ChartSection from './components/ChartSection';
import InsightPanel from './components/InsightPanel';
import DataConnect from './components/DataConnect';
import { SHEET_URL_1, SHEET_URL_2, SHEET_URL_3, SHEET_URL_4, SHEET_URL_5, SHEET_URL_6 } from './constants';

// Palette for charts - UNTOUCHED as requested
const CHART_COLORS = [
  '#f9cb9c', // Orange
  '#b6d7a8', // Green
  '#3c78d8', // Blue
  '#b6d7a8', // Green
  '#3c78d8', // Blue
  '#ef4444', // Red
  '#f9cb9c', // Orange14b8a6
  '#f9cb9c', // Teal
];

type TabType = 'online_volume' | 'online_valeur' | 'commercial_volume' | 'commercial_valeur' | 'offline_volume' | 'offline_valeur';

function App() {
  const [activeTab, setActiveTab] = useState<TabType>('online_volume');
  const [openDropdown, setOpenDropdown] = useState<'online' | 'commercial' | 'offline' | null>(null);
  const [data, setData] = useState<DailyMetric[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [activeMetrics, setActiveMetrics] = useState<string[]>([]);
  const [activeDates, setActiveDates] = useState<string[]>([]);

  const currentSheetUrl = useMemo(() => {
    switch (activeTab) {
      case 'online_volume': return SHEET_URL_1;
      case 'online_valeur': return SHEET_URL_2;
      case 'commercial_volume': return SHEET_URL_3;
      case 'commercial_valeur': return SHEET_URL_4;
      case 'offline_volume': return SHEET_URL_5;
      case 'offline_valeur': return SHEET_URL_6;
      default: return SHEET_URL_1;
    }
  }, [activeTab]);

  const getPageTitle = () => {
    switch (activeTab) {
      case 'online_volume': return 'Bridge Online - Volume';
      case 'online_valeur': return 'Bridge Online - Valeur';
      case 'commercial_volume': return 'Bridge Commercial - Volume';
      case 'commercial_valeur': return 'Bridge Commercial - Valeur';
      case 'offline_volume': return 'Bridge Offline - Volume';
      case 'offline_valeur': return 'Bridge Offline - Valeur';
      default: return '';
    }
  };

  // Handler for data loading - reset state when new data comes in
  const handleDataLoaded = (newData: DailyMetric[], newCategories: string[]) => {
    setData(newData);
    setAvailableCategories(newCategories);
    
    // Initialize only the first two dates as active
    const initialDates = newData.map(d => d.date).slice(0, 2);
    setActiveDates(initialDates);

    // Reset active metrics: 9 for commercial, 7 for online, 6 for offline
    if (newCategories.length > 0) {
      let defaultCount = 7;
      if (activeTab.startsWith('commercial')) defaultCount = 9;
      if (activeTab.startsWith('offline')) defaultCount = 6;
      setActiveMetrics(newCategories.slice(0, defaultCount));
    }
  };

  const handleTabChange = (tab: TabType) => {
    if (tab === activeTab) return;
    // Clear data temporarily while loading new tab to avoid confusion
    setData([]);
    setActiveTab(tab);
  };

  const toggleMetric = (metric: string) => {
    setActiveMetrics(prev => 
      prev.includes(metric) 
        ? prev.filter(m => m !== metric)
        : [...prev, metric]
    );
  };

  const toggleDate = (date: string) => {
    setActiveDates(prev => 
      prev.includes(date) 
        ? prev.filter(d => d !== date)
        : [...prev, date]
    );
  };

  const selectAllDates = () => {
    if (activeDates.length === data.length) {
      setActiveDates([]);
    } else {
      setActiveDates(data.map(d => d.date));
    }
  };

  // Helper to find the Ecart Key
  const ecartKey = useMemo(() => {
    return availableCategories.find(c => 
      c.toLowerCase().includes('ecart') && (c.includes('%') || c.toLowerCase().includes('pourcent'))
    ) || availableCategories.find(c => c.toLowerCase().includes('ecart'));
  }, [availableCategories]);

  // Filter categories to only show up to 'End of period'
  const displayCategories = useMemo(() => {
    const endOfPeriodIndex = availableCategories.findIndex(c => c.toLowerCase().includes('end of period'));
    if (endOfPeriodIndex !== -1) {
      return availableCategories.slice(0, endOfPeriodIndex + 1);
    }
    return availableCategories;
  }, [availableCategories]);

  // Calculate Ecart Threshold based on active tab
  const ecartThreshold = useMemo(() => {
    if (activeTab.startsWith('commercial')) return 0.01; // 1%
    if (activeTab.startsWith('online')) return 0.03; // 3%
    if (activeTab.startsWith('offline')) return 0.05; // 5%
    return 0.05; // default fallback
  }, [activeTab]);

  // Calculate YTD Ecart (First column)
  const ytdEcart = useMemo(() => {
    if (data.length === 0 || !ecartKey) return 0;
    // Assuming first column is always YTD
    return (Number(data[0][ecartKey]) || 0);
  }, [data, ecartKey]);

  // Calculate Average Ecart en %
  const averageEcart = useMemo(() => {
    if (data.length === 0 || !ecartKey) return 0;
    
    const filteredData = data.filter(d => activeDates.includes(d.date) && d.date !== '2026');
    if (filteredData.length === 0) return 0;

    const sum = filteredData.reduce((acc, curr) => acc + (Number(curr[ecartKey]) || 0), 0);
    return sum / filteredData.length;
  }, [data, activeDates, ecartKey]);

  // Filter data passed to charts based on active dates
  const visibleData = useMemo(() => {
    return data.filter(d => activeDates.includes(d.date));
  }, [data, activeDates]);

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (visibleData.length === 0) return;
    setIsExporting(true);

    try {
      // 1. Filter data to only include active metrics
      const exportData = visibleData.map(row => {
        const newRow: any = { Date: row.date };
        activeMetrics.forEach(metric => {
          newRow[metric] = row[metric];
        });
        return newRow;
      });

      // 2. Create a new workbook and worksheet
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Données et Graphiques');

      // 3. Add headers and data
      if (exportData.length > 0) {
        const headers = Object.keys(exportData[0]);
        worksheet.addRow(headers);
        
        // Style headers
        const headerRow = worksheet.getRow(1);
        headerRow.font = { bold: true };
        headerRow.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE2E8F0' }
        };

        exportData.forEach(row => {
          worksheet.addRow(headers.map(h => row[h]));
        });

        // Auto-fit columns
        worksheet.columns.forEach(column => {
          column.width = 15;
        });
      }

      // 4. Capture the charts as an image
      const chartContainer = document.getElementById('export-charts-container');
      if (chartContainer) {
        // Use html2canvas to capture the element
        const canvas = await html2canvas(chartContainer, {
          scale: 2, // Higher resolution
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff'
        });
        
        const imageData = canvas.toDataURL('image/png');
        
        // Add image to workbook
        const imageId = workbook.addImage({
          base64: imageData,
          extension: 'png',
        });

        // Calculate position for the image (below the data table)
        const startRow = exportData.length + 3;
        
        // Add the image to the worksheet
        worksheet.addImage(imageId, {
          tl: { col: 0, row: startRow },
          ext: { width: canvas.width * 0.5, height: canvas.height * 0.5 } // Scale down slightly for Excel
        });
      }

      // 5. Generate and download the file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `export_${activeTab}_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Une erreur est survenue lors de l\'export.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen pb-12 bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3">
                 <img 
                   src="https://play-lh.googleusercontent.com/HLe4z0GgVE0Tv391-CVc1B1YU-6yM3qGQc29g-QL4qH_M16bE7b_s2ni_y5jqQy8djIj" 
                   alt="Veepee Logo" 
                   className="w-10 h-10 rounded-md object-contain"
                 />
                 <h1 className="text-xl font-bold text-slate-900 tracking-tight">Bridge 2026</h1>
              </div>
              <a 
                href="https://aistudio.google.com/apps/46b8cc22-94c8-4e15-9204-7c9f6a562f14?source=&showAssistant=true&showPreview=true" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm font-medium text-slate-500 hover:text-[#EC008C] transition-colors flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-md border border-slate-200 hover:border-[#EC008C]"
              >
                Bridge à la marque
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
              </a>
            </div>
            
            {/* Tab Navigation */}
            <div className="flex space-x-2">
              {openDropdown && (
                <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)}></div>
              )}
              
              {/* Bridge Online Dropdown */}
              <div className="relative z-50">
                <button
                  onClick={() => setOpenDropdown(openDropdown === 'online' ? null : 'online')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-all flex items-center gap-2 ${
                    activeTab.startsWith('online') 
                      ? 'bg-slate-100 text-[#EC008C] shadow-sm' 
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Bridge online
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${openDropdown === 'online' ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                </button>
                {openDropdown === 'online' && (
                  <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 shadow-lg rounded-md py-1">
                    <button
                      onClick={() => { handleTabChange('online_volume'); setOpenDropdown(null); }}
                      className={`w-full text-left px-4 py-2 text-sm ${activeTab === 'online_volume' ? 'text-[#EC008C] bg-slate-50 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      Bridge en volume
                    </button>
                    <button
                      onClick={() => { handleTabChange('online_valeur'); setOpenDropdown(null); }}
                      className={`w-full text-left px-4 py-2 text-sm ${activeTab === 'online_valeur' ? 'text-[#EC008C] bg-slate-50 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      Bridge en valeur
                    </button>
                  </div>
                )}
              </div>

              {/* Bridge Commercial Dropdown */}
              <div className="relative z-50">
                <button
                  onClick={() => setOpenDropdown(openDropdown === 'commercial' ? null : 'commercial')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-all flex items-center gap-2 ${
                    activeTab.startsWith('commercial') 
                      ? 'bg-slate-100 text-[#EC008C] shadow-sm' 
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Bridge commercial
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${openDropdown === 'commercial' ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                </button>
                {openDropdown === 'commercial' && (
                  <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 shadow-lg rounded-md py-1">
                    <button
                      onClick={() => { handleTabChange('commercial_volume'); setOpenDropdown(null); }}
                      className={`w-full text-left px-4 py-2 text-sm ${activeTab === 'commercial_volume' ? 'text-[#EC008C] bg-slate-50 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      Bridge en volume
                    </button>
                    <button
                      onClick={() => { handleTabChange('commercial_valeur'); setOpenDropdown(null); }}
                      className={`w-full text-left px-4 py-2 text-sm ${activeTab === 'commercial_valeur' ? 'text-[#EC008C] bg-slate-50 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      Bridge en valeur
                    </button>
                  </div>
                )}
              </div>

              {/* Bridge Offline Dropdown */}
              <div className="relative z-50">
                <button
                  onClick={() => setOpenDropdown(openDropdown === 'offline' ? null : 'offline')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-all flex items-center gap-2 ${
                    activeTab.startsWith('offline') 
                      ? 'bg-slate-100 text-[#EC008C] shadow-sm' 
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Bridge offline
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${openDropdown === 'offline' ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                </button>
                {openDropdown === 'offline' && (
                  <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 shadow-lg rounded-md py-1">
                    <button
                      onClick={() => { handleTabChange('offline_volume'); setOpenDropdown(null); }}
                      className={`w-full text-left px-4 py-2 text-sm ${activeTab === 'offline_volume' ? 'text-[#EC008C] bg-slate-50 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      Bridge en volume
                    </button>
                    <button
                      onClick={() => { handleTabChange('offline_valeur'); setOpenDropdown(null); }}
                      className={`w-full text-left px-4 py-2 text-sm ${activeTab === 'offline_valeur' ? 'text-[#EC008C] bg-slate-50 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      Bridge en valeur
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
          <>
            <div className="flex items-center justify-between mb-8">
               <h2 className="text-2xl font-bold text-slate-900">
                 {getPageTitle()}
               </h2>
               <button
                 onClick={handleExport}
                 disabled={isExporting || visibleData.length === 0}
                 className={`flex items-center gap-2 px-4 py-2 border rounded-md text-sm font-medium shadow-sm transition-colors ${
                   isExporting || visibleData.length === 0
                     ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                     : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                 }`}
               >
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-download"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                 {isExporting ? 'Export en cours...' : 'Exporter Excel'}
               </button>
            </div>

            {/* KPI Cards */}
            <div className="mb-8 grid grid-cols-1 gap-6 max-w-sm">
              {/* Average Card */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-[#EC008C]">
                <p className="text-sm font-medium text-slate-500">Moyenne Ecart en %</p>
                <div className="flex items-baseline mt-1 gap-2">
                  <p className={`text-3xl font-bold ${Math.abs(averageEcart) > ecartThreshold ? 'text-red-600' : 'text-slate-900'}`}>
                    {new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 2 }).format(averageEcart)}
                  </p>
                  <span className="text-xs text-slate-400 font-normal">
                    (sur {activeDates.filter(d => d !== '2026').length} dates)
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Filter Dates */}
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-bold text-slate-900">Périodes</h3>
                    <button 
                      onClick={selectAllDates}
                      className="text-xs text-[#EC008C] hover:text-[#C0006C] font-medium"
                    >
                      {activeDates.length === data.length ? 'Tout décocher' : 'Tout cocher'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.length === 0 && (
                      <p className="text-xs text-slate-400 italic">Chargement...</p>
                    )}
                    {data.map((row, idx) => {
                      const isSelected = activeDates.includes(row.date);
                      return (
                        <button
                          key={`${row.date}-${idx}`}
                          onClick={() => toggleDate(row.date)}
                          className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
                            isSelected 
                              ? 'bg-blue-50 border-blue-200 text-blue-700 font-medium' 
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {row.date}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Filter Metrics */}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Métriques</h3>
                  <div className="flex flex-wrap gap-2">
                    {displayCategories.length === 0 && (
                      <p className="text-xs text-slate-400 italic">Chargement...</p>
                    )}
                    {displayCategories.map((cat, idx) => {
                      const isSelected = activeMetrics.includes(cat);
                      const color = CHART_COLORS[activeMetrics.indexOf(cat) % CHART_COLORS.length];
                      return (
                        <button
                          key={`${cat}-${idx}`}
                          onClick={() => toggleMetric(cat)}
                          className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-md border transition-colors ${
                            isSelected
                              ? 'bg-slate-100 border-slate-200 text-slate-800 font-medium'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {isSelected && (
                            <span 
                              className="w-2 h-2 rounded-full flex-shrink-0" 
                              style={{ backgroundColor: color }}
                            />
                          )}
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Main Content Area */}
              <div className="lg:col-span-3 space-y-6">
                <DataConnect 
                  sheetUrl={currentSheetUrl} 
                  onDataLoaded={handleDataLoaded} 
                />
                
                <ChartSection 
                  data={visibleData} 
                  activeMetrics={activeMetrics} 
                  colors={CHART_COLORS}
                  ecartKey={ecartKey}
                  ecartThreshold={ecartThreshold}
                />
              </div>

              {/* Sidebar / Controls */}
              <div className="space-y-6">
                {/* AI Panel */}
                <InsightPanel data={visibleData} activeMetrics={activeMetrics} />
              </div>
            </div>
          </>
      </main>
    </div>
  );
}

export default App;