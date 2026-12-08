import React, { useEffect, useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LabelList
} from 'recharts';
import { AlertCircle, Loader2, FileSpreadsheet, Filter, Wifi, WifiOff } from 'lucide-react';

interface UnifiedRow {
  date: string;
  brand: string;
  quantity: number;
  valuation: number;
  sector: string;
  type: string;
  country_b2b: string;
  campaign_source_code: string;
}

const SHEET_ID = '1ENGV2ZM6Ln0ekcll54edlFjHessmpfLLTIq3PDnqB5w';
const GID_CLEARANCE = '1204462477';
const GID_LPC = '1836595041';

const COLORS = ['#EC008C', '#111827', '#4B5563', '#F472B6', '#9D174D', '#6B7280', '#FBCFE8', '#374151', '#BE185D', '#E5E7EB'];

const parseNumber = (val: any) => {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[\s€$]/g, '');
    if (cleaned.includes(',') && !cleaned.includes('.')) {
      return parseFloat(cleaned.replace(',', '.')) || 0;
    }
    return parseFloat(cleaned.replace(/,/g, '')) || 0;
  }
  return 0;
};

const normalizeData = (data: any[], source: 'clearance' | 'lpc'): UnifiedRow[] => {
  return data.map(row => {
    // Match dates
    let date = '';
    if (source === 'clearance') {
      date = row['DATE ENTREE'] || '';
    } else {
      date = row['orientation_date - Year-Month'] || row['orientation_date'] || '';
    }
      
    // Match brands
    const brand = row['brand_name'] || row['brand name'] || row['Brand Name'] || row['marques'] || 'Inconnu';
    
    // Match quantity & valuation
    const getVal = (...keys: string[]) => {
      for (const key of keys) {
        if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
          return row[key];
        }
      }
      return 0;
    };

    const getDynamicKey = (keywords: string[]) => {
      const keys = Object.keys(row);
      const match = keys.find(k => {
        const lower = String(k).toLowerCase().replace(/[^a-z0-9]/g, '');
        return keywords.some(kw => lower.includes(kw));
      });
      return match && row[match] !== undefined && row[match] !== null && String(row[match]).trim() !== '' ? String(row[match]).trim() : 'Inconnu';
    };

    const quantity = parseNumber(getVal('SUM of quantity', 'SUM of volume', 'quantity', 'volume'));
    const valuation = parseNumber(getVal('SUM of valuation', 'SUM of value', 'valuation', 'value'));
    
    // Sector, Type, Country, Campaign
    const sector = row['main_european_sector'] || row['main european sector'] || row['Main European Sector'] || 'Inconnu';
    const type = row['type'] || row['Type'] || row['TYPE'] || 'Inconnu';
    const country_b2b = row['country_b2b_code'] || row['COUNTRY_B2B_CODE'] || row['Country B2B Code'] || row['country_b2b'] || 'Inconnu';
    const campaign_source_code = getDynamicKey(['campaign', 'campagne', 'sourcecode']);

    return {
      date: String(date),
      brand: String(brand),
      quantity,
      valuation,
      sector: String(sector),
      type: String(type),
      country_b2b: String(country_b2b),
      campaign_source_code: String(campaign_source_code)
    };
  });
};

export default function Dashboard() {
  const [data, setData] = useState<UnifiedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUsingMock, setIsUsingMock] = useState(false);

  // Table filters
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterBrand, setFilterBrand] = useState<string>('');
  const [filterSector, setFilterSector] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('');
  const [filterCountry, setFilterCountry] = useState<string>('');
  const [filterCampaign, setFilterCampaign] = useState<string>('');
  const [viewMode, setViewMode] = useState<'quantity' | 'valuation'>('quantity');
  
  const [statusClearance, setStatusClearance] = useState<'loading' | 'live' | 'error'>('loading');
  const [statusLPC, setStatusLPC] = useState<'loading' | 'live' | 'error'>('loading');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const fetchCSV = (gid: string): Promise<any[]> => {
          return new Promise((resolve, reject) => {
            const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}&_cb=${new Date().getTime()}`;
            Papa.parse(url, {
              download: true,
              header: true,
              dynamicTyping: true,
              skipEmptyLines: true,
              complete: (results) => {
                const firstRow = results.data[0] as any;
                if (firstRow && Object.keys(firstRow).some(k => String(k).toLowerCase().includes('<!doctype') || String(k).toLowerCase().includes('<html'))) {
                  reject(new Error("Document non public"));
                } else if (results.errors.length > 0 && results.data.length === 0) {
                  reject(new Error(results.errors[0].message));
                } else {
                  resolve(results.data);
                }
              },
              error: (err) => reject(err)
            });
          });
        };

        const [sheetClearance, sheetLPC] = await Promise.all([
          fetchCSV(GID_CLEARANCE)
            .then(data => { setStatusClearance('live'); return data; })
            .catch(() => { setStatusClearance('error'); return []; }),
          fetchCSV(GID_LPC)
            .then(data => { setStatusLPC('live'); return data; })
            .catch(() => { setStatusLPC('error'); return []; })
        ]);

        const normalizedClearance = normalizeData(sheetClearance, 'clearance');
        const normalizedLPC = normalizeData(sheetLPC, 'lpc');

        // Combine both sheets into one unified dataset
        const rawCombined = [...normalizedClearance, ...normalizedLPC];

        // Aggregate by Date + Brand
        const aggregatedMap = new Map<string, UnifiedRow>();
        
        rawCombined.forEach(row => {
          if (!row.date || !row.brand) return;
          
          const brand = row.brand.trim().toUpperCase();
          const date = row.date.trim();
          const sector = row.sector.trim();
          const type = row.type.trim();
          const country_b2b = row.country_b2b.trim();
          const campaign_source_code = row.campaign_source_code.trim();
          
          const key = `${date}_${brand}_${sector}_${type}_${country_b2b}_${campaign_source_code}`;
          
          if (aggregatedMap.has(key)) {
            const existing = aggregatedMap.get(key)!;
            existing.quantity += row.quantity;
            existing.valuation += row.valuation;
          } else {
            aggregatedMap.set(key, {
              date,
              brand,
              sector,
              type,
              country_b2b,
              campaign_source_code,
              quantity: row.quantity,
              valuation: row.valuation
            });
          }
        });

        const combinedData = Array.from(aggregatedMap.values());

        if (combinedData.length === 0) {
          throw new Error("Impossible de charger les données. Le document n'est peut-être pas public.");
        }

        setData(combinedData);
        setError(null);
        setIsUsingMock(false);
      } catch (err: any) {
        console.error("Error fetching sheets:", err);
        setError(err.message || "Erreur lors du chargement des données.");
        loadMockData();
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const loadMockData = () => {
    setIsUsingMock(true);
    const mockData: UnifiedRow[] = [];
    const brands = ['Nike', 'Adidas', 'Puma', 'Reebok', 'Under Armour', 'Asics', 'New Balance', 'Vans', 'Converse', 'Fila', 'Salomon', 'Columbia'];
    const sectors = ['Fashion', 'Sportswear', 'Footwear', 'Accessories', 'Outdoor'];
    const types = ['Clearance', 'LPC', 'Standard'];
    const countries = ['FR', 'ES', 'IT', 'DE', 'BE'];
    const campaigns = ['CAMP_01', 'CAMP_02', 'CAMP_03', 'CAMP_04', 'CAMP_05'];
    
    for (let i = 0; i < 500; i++) {
      const year = Math.random() > 0.3 ? '2026' : '2025';
      const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
      
      mockData.push({
        quantity: Math.floor(Math.random() * 1000) + 50,
        valuation: Math.floor(Math.random() * 50000) + 1000,
        date: `${year}-${month}-15`,
        brand: brands[Math.floor(Math.random() * brands.length)],
        sector: sectors[Math.floor(Math.random() * sectors.length)],
        type: types[Math.floor(Math.random() * types.length)],
        country_b2b: countries[Math.floor(Math.random() * countries.length)],
        campaign_source_code: campaigns[Math.floor(Math.random() * campaigns.length)],
      });
    }
    setData(mockData);
  };

  const { baseData2026, uniqueDates, uniqueBrands, uniqueSectors, uniqueTypes, uniqueCountries, uniqueCampaigns } = useMemo(() => {
    if (!data.length) return { baseData2026: [], uniqueDates: [], uniqueBrands: [], uniqueSectors: [], uniqueTypes: [], uniqueCountries: [], uniqueCampaigns: [] };
    const d2026 = data.filter(row => row.date.includes('2026'));
    return {
      baseData2026: d2026,
      uniqueDates: Array.from(new Set(d2026.map(d => d.date))).sort(),
      uniqueBrands: Array.from(new Set(d2026.map(d => d.brand))).sort(),
      uniqueSectors: Array.from(new Set(d2026.map(d => d.sector))).sort(),
      uniqueTypes: Array.from(new Set(d2026.map(d => d.type))).sort(),
      uniqueCountries: Array.from(new Set(d2026.map(d => d.country_b2b))).sort(),
      uniqueCampaigns: Array.from(new Set(d2026.map(d => d.campaign_source_code))).sort()
    };
  }, [data]);

  const filteredData = useMemo(() => {
    return baseData2026.filter(row => {
      const matchDate = filterDate ? row.date === filterDate : true;
      const matchBrand = filterBrand ? row.brand === filterBrand : true;
      const matchSector = filterSector ? row.sector === filterSector : true;
      const matchType = filterType ? row.type === filterType : true;
      const matchCountry = filterCountry ? row.country_b2b === filterCountry : true;
      const matchCampaign = filterCampaign ? row.campaign_source_code === filterCampaign : true;
      return matchDate && matchBrand && matchSector && matchType && matchCountry && matchCampaign;
    });
  }, [baseData2026, filterDate, filterBrand, filterSector, filterType, filterCountry, filterCampaign]);

  const { top10Brands, topSectors, topCountries, topTypes, topCampaigns, totalQuantity, totalValuation, tableData } = useMemo(() => {
    const brandStats: Record<string, { quantity: number, valuation: number }> = {};
    const sectorStats: Record<string, { quantity: number, valuation: number }> = {};
    const countryStats: Record<string, { quantity: number, valuation: number }> = {};
    const typeStats: Record<string, { quantity: number, valuation: number }> = {};
    const campaignStats: Record<string, { quantity: number, valuation: number, sector: string, country: string }> = {};
    
    let tQuantity = 0;
    let tValuation = 0;

    filteredData.forEach(row => {
      tQuantity += row.quantity;
      tValuation += row.valuation;

      if (!brandStats[row.brand]) brandStats[row.brand] = { quantity: 0, valuation: 0 };
      brandStats[row.brand].quantity += row.quantity;
      brandStats[row.brand].valuation += row.valuation;

      if (!sectorStats[row.sector]) sectorStats[row.sector] = { quantity: 0, valuation: 0 };
      sectorStats[row.sector].quantity += row.quantity;
      sectorStats[row.sector].valuation += row.valuation;

      if (!countryStats[row.country_b2b]) countryStats[row.country_b2b] = { quantity: 0, valuation: 0 };
      countryStats[row.country_b2b].quantity += row.quantity;
      countryStats[row.country_b2b].valuation += row.valuation;

      if (!typeStats[row.type]) typeStats[row.type] = { quantity: 0, valuation: 0 };
      typeStats[row.type].quantity += row.quantity;
      typeStats[row.type].valuation += row.valuation;

      if (!campaignStats[row.campaign_source_code]) {
        campaignStats[row.campaign_source_code] = { 
          quantity: 0, 
          valuation: 0,
          sector: row.sector,
          country: row.country_b2b
        };
      }
      campaignStats[row.campaign_source_code].quantity += row.quantity;
      campaignStats[row.campaign_source_code].valuation += row.valuation;
    });

    const sortByMode = (a: any, b: any) => b[viewMode] - a[viewMode];

    const sortedBrands = Object.entries(brandStats)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort(sortByMode)
      .slice(0, 10);

    const sortedSectors = Object.entries(sectorStats)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort(sortByMode)
      .slice(0, 6);

    const sortedCountries = Object.entries(countryStats)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort(sortByMode)
      .slice(0, 10);

    const sortedTypes = Object.entries(typeStats)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort(sortByMode);

    const sortedCampaigns = Object.entries(campaignStats)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort(sortByMode)
      .slice(0, 20);

    return {
      top10Brands: sortedBrands,
      topSectors: sortedSectors,
      topCountries: sortedCountries,
      topTypes: sortedTypes,
      topCampaigns: sortedCampaigns,
      totalQuantity: tQuantity,
      totalValuation: tValuation,
      tableData: [...filteredData].sort((a, b) => a.date.localeCompare(b.date) || a.brand.localeCompare(b.brand))
    };
  }, [filteredData, viewMode]);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-[#EC008C]" />
          <p className="text-lg font-medium text-slate-600">Chargement des données depuis Google Sheets...</p>
        </div>
      </div>
    );
  }

  const formatValue = (val: number, compact: boolean = false) => {
    if (viewMode === 'valuation') {
      return new Intl.NumberFormat('fr-FR', { 
        style: 'currency', 
        currency: 'EUR', 
        maximumFractionDigits: 0,
        notation: compact ? 'compact' : 'standard'
      }).format(val);
    }
    return new Intl.NumberFormat('fr-FR', {
      notation: compact ? 'compact' : 'standard'
    }).format(val);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10 font-sans">
      <div className="mx-auto max-w-7xl space-y-8">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tableau de Bord KPI</h1>
              
              <div className="flex items-center gap-2">
                {statusClearance === 'live' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 border border-emerald-200">
                    <Wifi className="h-3.5 w-3.5" />
                    Clearance (Live)
                  </span>
                ) : statusClearance === 'error' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-200">
                    <WifiOff className="h-3.5 w-3.5" />
                    Clearance (Erreur)
                  </span>
                ) : null}

                {statusLPC === 'live' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 border border-emerald-200">
                    <Wifi className="h-3.5 w-3.5" />
                    LPC (Live)
                  </span>
                ) : statusLPC === 'error' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-200">
                    <WifiOff className="h-3.5 w-3.5" />
                    LPC (Erreur)
                  </span>
                ) : null}
              </div>
            </div>
            <p className="text-slate-500 mt-1">Analyse globale Clearance & LPC (Année 2026)</p>
          </div>
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex bg-pink-50 p-1 rounded-lg border border-pink-100 w-fit">
              <button
                onClick={() => setViewMode('quantity')}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${viewMode === 'quantity' ? 'bg-[#EC008C] text-white shadow-sm' : 'text-pink-600 hover:text-[#EC008C] hover:bg-pink-100/50'}`}
              >
                Quantité
              </button>
              <button
                onClick={() => setViewMode('valuation')}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${viewMode === 'valuation' ? 'bg-[#EC008C] text-white shadow-sm' : 'text-pink-600 hover:text-[#EC008C] hover:bg-pink-100/50'}`}
              >
                Valorisation
              </button>
            </div>
            <a 
              href={`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-slate-200 shadow-sm hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium text-slate-700 hidden sm:inline">Ouvrir Google Sheets</span>
            </a>
          </div>
        </div>

        {/* Global Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
            <label className="text-xs font-semibold text-slate-500 uppercase">Date</label>
            <select 
              className="w-full border border-slate-300 rounded-md text-sm p-2 bg-slate-50 focus:ring-2 focus:ring-[#EC008C] focus:border-[#EC008C] outline-none"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
            >
              <option value="">Toutes les dates</option>
              {uniqueDates.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
            <label className="text-xs font-semibold text-slate-500 uppercase">Marque</label>
            <select 
              className="w-full border border-slate-300 rounded-md text-sm p-2 bg-slate-50 focus:ring-2 focus:ring-[#EC008C] focus:border-[#EC008C] outline-none"
              value={filterBrand}
              onChange={e => setFilterBrand(e.target.value)}
            >
              <option value="">Toutes les marques</option>
              {uniqueBrands.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
            <label className="text-xs font-semibold text-slate-500 uppercase">Secteur</label>
            <select 
              className="w-full border border-slate-300 rounded-md text-sm p-2 bg-slate-50 focus:ring-2 focus:ring-[#EC008C] focus:border-[#EC008C] outline-none"
              value={filterSector}
              onChange={e => setFilterSector(e.target.value)}
            >
              <option value="">Tous les secteurs</option>
              {uniqueSectors.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
            <label className="text-xs font-semibold text-slate-500 uppercase">Type</label>
            <select 
              className="w-full border border-slate-300 rounded-md text-sm p-2 bg-slate-50 focus:ring-2 focus:ring-[#EC008C] focus:border-[#EC008C] outline-none"
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
            >
              <option value="">Tous les types</option>
              {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
            <label className="text-xs font-semibold text-slate-500 uppercase">Pays B2B</label>
            <select 
              className="w-full border border-slate-300 rounded-md text-sm p-2 bg-slate-50 focus:ring-2 focus:ring-[#EC008C] focus:border-[#EC008C] outline-none"
              value={filterCountry}
              onChange={e => setFilterCountry(e.target.value)}
            >
              <option value="">Tous les pays</option>
              {uniqueCountries.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-[150px]">
            <label className="text-xs font-semibold text-slate-500 uppercase">Campagne</label>
            <select 
              className="w-full border border-slate-300 rounded-md text-sm p-2 bg-slate-50 focus:ring-2 focus:ring-[#EC008C] focus:border-[#EC008C] outline-none"
              value={filterCampaign}
              onChange={e => setFilterCampaign(e.target.value)}
            >
              <option value="">Toutes les campagnes</option>
              {uniqueCampaigns.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {(filterDate || filterBrand || filterSector || filterType || filterCountry || filterCampaign) && (
            <button 
              onClick={() => { setFilterDate(''); setFilterBrand(''); setFilterSector(''); setFilterType(''); setFilterCountry(''); setFilterCampaign(''); }}
              className="text-sm text-[#EC008C] hover:text-[#BE185D] font-medium px-4 py-2 rounded-md hover:bg-pink-50 transition-colors"
            >
              Réinitialiser
            </button>
          )}
        </div>

        {isUsingMock && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-amber-800">Données de démonstration actives</h3>
              <p className="text-sm text-amber-700 mt-1">
                Impossible d'accéder aux Google Sheets directement (probablement privés ou non publiés sur le web). 
                L'interface utilise des données générées aléatoirement pour démontrer les fonctionnalités demandées.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider">Quantité Totale (2026)</h3>
            <p className="text-4xl font-bold text-slate-900 mt-2">
              {new Intl.NumberFormat('fr-FR').format(totalQuantity)}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider">Valorisation Totale (2026)</h3>
            <p className="text-4xl font-bold text-slate-900 mt-2">
              {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(totalValuation)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col">
            <h3 className="text-lg font-semibold text-slate-900 mb-6">Top 10 Marques en {viewMode === 'quantity' ? 'Quantité' : 'Valorisation'} (2026)</h3>
            <div className="flex-1 min-h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top10Brands} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                  <XAxis type="number" tickFormatter={(val) => formatValue(val, true)} />
                  <YAxis dataKey="name" type="category" width={100} tick={{ fill: '#475569', fontSize: 12 }} />
                  <Tooltip 
                    formatter={(value: number) => formatValue(value)}
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey={viewMode} fill="#EC008C" radius={[0, 4, 4, 0]} barSize={24}>
                    {top10Brands.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                    <LabelList 
                      dataKey={viewMode} 
                      position="right" 
                      formatter={(val: number) => formatValue(val, true)} 
                      style={{ fill: '#475569', fontSize: 11, fontWeight: 500 }} 
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col">
            <h3 className="text-lg font-semibold text-slate-900 mb-6">Top Main European Sector ({viewMode === 'quantity' ? 'Quantité' : 'Valorisation'})</h3>
            <div className="flex-1 min-h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={topSectors}
                    cx="50%"
                    cy="45%"
                    innerRadius={80}
                    outerRadius={130}
                    paddingAngle={2}
                    dataKey={viewMode}
                    stroke="none"
                    label={({ value }) => formatValue(value, true)}
                    labelLine={{ stroke: '#cbd5e1', strokeWidth: 1 }}
                  >
                    {topSectors.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => formatValue(value)}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36}
                    iconType="circle"
                    formatter={(value) => <span className="text-slate-700 font-medium ml-1">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col">
            <h3 className="text-lg font-semibold text-slate-900 mb-6">Répartition par Pays B2B ({viewMode === 'quantity' ? 'Quantité' : 'Valorisation'})</h3>
            <div className="flex-1 min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCountries} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} />
                  <YAxis tickFormatter={(val) => formatValue(val, true)} />
                  <Tooltip 
                    formatter={(value: number) => formatValue(value)}
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey={viewMode} fill="#EC008C" radius={[4, 4, 0, 0]} barSize={40}>
                    {topCountries.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                    <LabelList 
                      dataKey={viewMode} 
                      position="top" 
                      formatter={(val: number) => formatValue(val, true)} 
                      style={{ fill: '#475569', fontSize: 11, fontWeight: 500 }} 
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col">
            <h3 className="text-lg font-semibold text-slate-900 mb-6">Répartition par Type ({viewMode === 'quantity' ? 'Quantité' : 'Valorisation'})</h3>
            <div className="flex-1 min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={topTypes}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey={viewMode}
                    stroke="none"
                    label={({ value }) => formatValue(value, true)}
                    labelLine={{ stroke: '#cbd5e1', strokeWidth: 1 }}
                  >
                    {topTypes.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => formatValue(value)}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36}
                    iconType="circle"
                    formatter={(value) => <span className="text-slate-700 font-medium ml-1">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col">
          <h3 className="text-lg font-semibold text-slate-900 mb-6">Top 20 Campaign Source Code ({viewMode === 'quantity' ? 'Quantité' : 'Valorisation'})</h3>
          <div className="flex-1 overflow-auto max-h-[400px] pr-2">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 rounded-tl-lg w-16">#</th>
                  <th className="px-4 py-3">Campagne</th>
                  <th className="px-4 py-3">Secteur</th>
                  <th className="px-4 py-3">Pays B2B</th>
                  <th className="px-4 py-3 text-right rounded-tr-lg">{viewMode === 'quantity' ? 'Quantité' : 'Valorisation'}</th>
                </tr>
              </thead>
              <tbody>
                {topCampaigns.length > 0 ? (
                  topCampaigns.map((campaign, index) => (
                    <tr key={index} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-500">{index + 1}</td>
                      <td className="px-4 py-3 font-medium text-slate-900 truncate max-w-[200px]" title={campaign.name}>{campaign.name}</td>
                      <td className="px-4 py-3 text-slate-600">{campaign.sector}</td>
                      <td className="px-4 py-3 text-slate-600">{campaign.country}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#EC008C]">
                        {formatValue(campaign[viewMode])}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Aucune donnée disponible
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Détail Consolidé (LPC + Clearance) - 2026</h3>
              <p className="text-sm text-slate-500">Somme exacte par Date et par Marque</p>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-50 px-3 py-1.5 rounded-md border border-slate-200">
              <span className="font-medium">{tableData.length} résultat(s)</span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-100 sticky top-0 z-10">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Marque</th>
                  <th className="px-6 py-3">Secteur</th>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-6 py-3">Pays B2B</th>
                  <th className="px-6 py-3">Campagne</th>
                  <th className="px-6 py-3 text-right">Quantité Totale</th>
                  <th className="px-6 py-3 text-right">Valorisation Totale</th>
                </tr>
              </thead>
              <tbody>
                {tableData.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-900">{row.date}</td>
                    <td className="px-6 py-4">{row.brand}</td>
                    <td className="px-6 py-4">{row.sector}</td>
                    <td className="px-6 py-4">{row.type}</td>
                    <td className="px-6 py-4">{row.country_b2b}</td>
                    <td className="px-6 py-4">{row.campaign_source_code}</td>
                    <td className="px-6 py-4 text-right font-medium">{new Intl.NumberFormat('fr-FR').format(row.quantity)}</td>
                    <td className="px-6 py-4 text-right">{new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(row.valuation)}</td>
                  </tr>
                ))}
                {tableData.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-slate-500">Aucune donnée trouvée pour ces filtres</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
