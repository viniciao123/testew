import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, TrendingUp, TrendingDown, ArrowRight, Save } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export default function History() {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [monthlyData, setMonthlyData] = useState([]);
  const [contributions, setContributions] = useState({});
  const [loading, setLoading] = useState(true);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 2020 + 1 }, (_, i) => 2020 + i);

  const fetchData = async () => {
    try {
      const response = await axios.get(`${API}/history/monthly?year=${selectedYear}`);
      
      // Create array for all 12 months
      const allMonths = Array.from({ length: 12 }, (_, i) => {
        const existingMonth = response.data.find(m => m.month === i + 1);
        return existingMonth || {
          month: i + 1,
          year: selectedYear,
          total_current: 0,
          monthly_contribution: 0
        };
      });
      
      setMonthlyData(allMonths);
      
      // Initialize contributions from existing data
      const contrib = {};
      allMonths.forEach(m => {
        contrib[m.month] = m.monthly_contribution || 0;
      });
      setContributions(contrib);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedYear]);

  const handleContributionChange = (month, value) => {
    setContributions(prev => ({
      ...prev,
      [month]: parseFloat(value) || 0
    }));
  };

  const saveContribution = async (month) => {
    try {
      await axios.put(
        `${API}/snapshots/monthly-contribution?year=${selectedYear}&month=${month}&contribution=${contributions[month]}`
      );
      toast.success('Valor aplicado salvo!');
      fetchData();
    } catch (error) {
      console.error('Error saving contribution:', error);
      toast.error('Erro ao salvar');
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2
    }).format(value || 0);
  };

  const calculateGrowth = (currentMonth) => {
    const current = monthlyData.find(m => m.month === currentMonth);
    const previous = monthlyData.find(m => m.month === currentMonth - 1);
    
    if (!current || !previous || previous.total_current === 0) {
      return { value: 0, percent: 0 };
    }
    
    const contrib = contributions[currentMonth - 1] || 0;
    const growth = current.total_current - previous.total_current - contrib;
    const growthPercent = (growth / previous.total_current) * 100;
    
    return { value: growth, percent: growthPercent };
  };

  // Prepare data for bar chart
  const chartData = monthlyData.map(m => ({
    month: MONTHS_SHORT[m.month - 1],
    value: m.total_current
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#a3e635]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Histórico
          </h1>
          <p className="text-slate-400 mt-2">Evolução patrimonial mês a mês</p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
            <SelectTrigger className="bg-slate-950/50 border-white/10 text-white w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-950 border-white/10 text-white">
              {years.map(year => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bar Chart */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Evolução do Patrimônio - {selectedYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
              <XAxis dataKey="month" stroke="#94a3b8" style={{ fontSize: '12px' }} />
              <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(148, 163, 184, 0.1)',
                  borderRadius: '8px',
                  color: '#fff'
                }}
                formatter={(value) => formatCurrency(value)}
              />
              <Bar dataKey="value" fill="#a3e635" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Monthly Timeline */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Detalhamento Mensal
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="flex gap-4 min-w-max pb-4">
              {monthlyData.map((month, index) => {
                const growth = index > 0 ? calculateGrowth(month.month) : null;
                const hasData = month.total_current > 0;
                
                return (
                  <div key={month.month} className="flex items-center gap-4">
                    {/* Month Card */}
                    <div className={`w-48 p-4 rounded-lg border transition-all ${
                      hasData 
                        ? 'bg-slate-800/50 border-white/10' 
                        : 'bg-slate-900/30 border-white/5'
                    }`}>
                      {/* Month Name */}
                      <div className="text-center mb-3">
                        <h3 className="font-bold text-white text-lg">{MONTHS_PT[month.month - 1]}</h3>
                      </div>
                      
                      {/* Patrimônio */}
                      <div className="mb-3">
                        <p className="text-xs text-slate-400 mb-1">Patrimônio</p>
                        <p className={`text-sm font-bold currency ${
                          hasData ? 'text-white' : 'text-slate-600'
                        }`}>
                          {formatCurrency(month.total_current)}
                        </p>
                      </div>
                      
                      {/* Valor Aplicado */}
                      <div>
                        <p className="text-xs text-slate-400 mb-1">Valor Aplicado</p>
                        <div className="flex gap-1">
                          <Input
                            type="number"
                            step="0.01"
                            value={contributions[month.month] || ''}
                            onChange={(e) => handleContributionChange(month.month, e.target.value)}
                            className="bg-slate-950/50 border-white/10 text-white text-xs h-8 px-2"
                            placeholder="0.00"
                          />
                          <Button
                            size="sm"
                            onClick={() => saveContribution(month.month)}
                            className="bg-[#a3e635]/10 text-[#a3e635] hover:bg-[#a3e635]/20 h-8 w-8 p-0"
                            title="Salvar"
                          >
                            <Save size={14} />
                          </Button>
                        </div>
                      </div>
                    </div>
                    
                    {/* Growth Arrow */}
                    {index < 11 && growth && (
                      <div className="flex flex-col items-center justify-center">
                        <ArrowRight className="text-slate-500 mb-1" size={20} />
                        {hasData && monthlyData[index + 1]?.total_current > 0 ? (
                          <div className={`text-xs font-bold flex items-center gap-1 ${
                            growth.percent >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                          }`}>
                            {growth.percent >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {Math.abs(growth.percent).toFixed(1)}%
                          </div>
                        ) : (
                          <div className="text-xs text-slate-600">-</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary */}
      {monthlyData.some(m => m.total_current > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Inicial</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyData.find(m => m.total_current > 0)?.total_current || 0)}
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Final</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyData[monthlyData.length - 1]?.total_current || 0)}
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Aportes Totais</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-[#a3e635] currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(Object.values(contributions).reduce((sum, v) => sum + v, 0))}
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Meses com Dados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {monthlyData.filter(m => m.total_current > 0).length} / 12
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
