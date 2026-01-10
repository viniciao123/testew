import { useState, useEffect } from 'react';
import axios from 'axios';
import { TrendingUp, TrendingDown, Wallet, DollarSign, RefreshCw, ArrowUpRight, ArrowDownRight, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { LineChart, Line, PieChart, Pie, Cell, ResponsiveContainer, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const CATEGORY_NAMES = {
  renda_fixa: 'Renda Fixa',
  acoes: 'Ações',
  fiis: 'FIIs',
  etfs: 'ETFs',
  criptomoedas: 'Criptomoedas',
  outros: 'Outros'
};

const CATEGORY_COLORS = {
  renda_fixa: '#a3e635',
  acoes: '#6366f1',
  fiis: '#34d399',
  etfs: '#f59e0b',
  criptomoedas: '#ec4899',
  outros: '#8b5cf6'
};

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedYear, setSelectedYear] = useState('all');
  const [portfolioEvolution, setPortfolioEvolution] = useState([]);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 2020 + 1 }, (_, i) => 2020 + i);

  const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  const fetchData = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedYear && selectedYear !== 'all') {
        params.append('year', selectedYear);
      }

      // Fetch summary and assets
      const [summaryRes, assetsRes] = await Promise.all([
        axios.get(`${API}/dashboard/summary?${params.toString()}`),
        axios.get(`${API}/assets`)
      ]);
      setSummary(summaryRes.data);
      setAssets(assetsRes.data);
      
      // Fetch evolution data from history
      try {
        const historyYear = selectedYear === 'all' ? currentYear : selectedYear;
        const evolutionRes = await axios.get(`${API}/history/monthly?year=${historyYear}`);
        
        const evolutionData = evolutionRes.data
          .sort((a, b) => a.month - b.month)
          .map(snap => ({
            month: MONTHS[snap.month - 1],
            value: snap.total_current,
            invested: snap.total_invested
          }));
        setPortfolioEvolution(evolutionData);
      } catch (error) {
        console.log('No evolution data available');
        setPortfolioEvolution([]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  const refreshPrices = async () => {
    setRefreshing(true);
    try {
      await axios.post(`${API}/assets/refresh-all-prices`);
      toast.success('Cotações atualizadas!');
      await fetchData();
    } catch (error) {
      console.error('Error refreshing prices:', error);
      toast.error('Erro ao atualizar cotações');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedYear]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#a3e635]"></div>
      </div>
    );
  }

  const pieData = summary?.by_category
    ? Object.entries(summary.by_category).map(([category, data]) => ({
        name: CATEGORY_NAMES[category],
        value: data.current,
        color: CATEGORY_COLORS[category]
      }))
    : [];

  const topPerformers = assets
    .map(asset => ({
      ...asset,
      gain: ((asset.current_price || asset.avg_price) - asset.avg_price) / asset.avg_price * 100
    }))
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 5);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Dashboard
          </h1>
          <p className="text-slate-400 mt-2">Visão geral dos seus investimentos</p>
        </div>
        <div className="flex items-center gap-4">
          <div>
            <Label className="text-slate-300 text-xs mb-1 block">Filtrar por Ano</Label>
            <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(value === 'all' ? 'all' : parseInt(value))}>
              <SelectTrigger className="bg-slate-950/50 border-white/10 text-white w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-950 border-white/10 text-white">
                <SelectItem value="all">Todos</SelectItem>
                {years.map(year => (
                  <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-slate-300 text-xs mb-1 block opacity-0">Action</Label>
            <Button
              onClick={refreshPrices}
              disabled={refreshing}
              data-testid="refresh-prices-btn"
              className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold px-6 py-6 rounded-full shadow-lg shadow-[#a3e635]/20 transition-all hover:scale-105 active:scale-95"
            >
              <RefreshCw size={18} className={refreshing ? 'animate-spin mr-2' : 'mr-2'} />
              Atualizar Cotações
            </Button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5 hover:border-[#a3e635]/20 transition-all duration-300 hover-lift" data-testid="total-invested-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Investido</CardTitle>
            <Wallet className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(summary?.total_invested)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5 hover:border-[#a3e635]/20 transition-all duration-300 hover-lift" data-testid="total-current-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Atual</CardTitle>
            <DollarSign className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(summary?.total_current)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5 hover:border-[#a3e635]/20 transition-all duration-300 hover-lift" data-testid="total-gain-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Ganho Total</CardTitle>
            {summary?.total_gain >= 0 ? (
              <TrendingUp className="h-4 w-4 text-[#34d399]" />
            ) : (
              <TrendingDown className="h-4 w-4 text-[#f43f5e]" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-black currency ${summary?.total_gain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'}`} style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(summary?.total_gain)}
            </div>
            <p className={`text-sm mt-1 flex items-center gap-1 ${summary?.total_gain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'}`}>
              {summary?.total_gain >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {summary?.total_gain_percent.toFixed(2)}%
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5 hover:border-[#a3e635]/20 transition-all duration-300 hover-lift" data-testid="total-assets-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total de Ativos</CardTitle>
            <Layers className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-white" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {summary?.total_assets || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Portfolio Evolution */}
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5" data-testid="evolution-chart">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Evolução Patrimonial {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {portfolioEvolution.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={portfolioEvolution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
                  <XAxis dataKey="month" stroke="#94a3b8" style={{ fontSize: '12px' }} />
                  <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(148, 163, 184, 0.1)',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                    formatter={(value) => formatCurrency(value)}
                  />
                  <Line type="monotone" dataKey="value" stroke="#a3e635" strokeWidth={3} dot={{ fill: '#a3e635', r: 4 }} name="Patrimônio" />
                  <Line type="monotone" dataKey="invested" stroke="#6366f1" strokeWidth={2} strokeDasharray="5 5" dot={{ fill: '#6366f1', r: 3 }} name="Investido" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
                <p className="text-lg mb-2">Nenhum dado disponível</p>
                <p className="text-sm">Crie snapshots mensais na aba Histórico</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Distribution Chart */}
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5" data-testid="distribution-chart">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Distribuição por Categoria
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={(entry) => `${entry.name}: ${((entry.value / summary.total_current) * 100).toFixed(1)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(148, 163, 184, 0.1)',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                    formatter={(value) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-slate-400">
                Nenhum ativo cadastrado
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Performance Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Top Performers */}
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5" data-testid="top-performers">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Melhores Performances
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topPerformers.length > 0 ? (
              <div className="space-y-4">
                {topPerformers.map((asset, index) => (
                  <div key={asset.id} className="flex items-center justify-between p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#a3e635]/20 flex items-center justify-center text-[#a3e635] font-bold text-sm">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-semibold text-white text-sm">{asset.name}</p>
                        <p className="text-xs text-slate-400">{CATEGORY_NAMES[asset.category]}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold text-sm flex items-center gap-1 ${
                        asset.gain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                      }`}>
                        {asset.gain >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                        {asset.gain.toFixed(2)}%
                      </p>
                      <p className="text-xs text-slate-400 currency">
                        {formatCurrency(asset.quantity * (asset.current_price || asset.avg_price))}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-slate-400">
                Nenhum ativo para exibir
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category Summary */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5" data-testid="category-summary">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Resumo por Categoria
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {summary?.by_category && Object.entries(summary.by_category).map(([category, data]) => {
              const gain = data.current - data.invested;
              const gainPercent = (gain / data.invested * 100);
              return (
                <div key={category} className="p-4 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-white">{CATEGORY_NAMES[category]}</h3>
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[category] }} />
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Investido:</span>
                      <span className="text-white currency">{formatCurrency(data.invested)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Atual:</span>
                      <span className="text-white currency">{formatCurrency(data.current)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Ganho:</span>
                      <span className={`font-semibold currency ${
                        gain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                      }`}>
                        {formatCurrency(gain)} ({gainPercent.toFixed(2)}%)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Ativos:</span>
                      <span className="text-white font-semibold">{data.count}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}