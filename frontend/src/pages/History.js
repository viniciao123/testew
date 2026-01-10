import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, TrendingUp, TrendingDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const CATEGORY_NAMES = {
  renda_fixa: 'Renda Fixa',
  acoes: 'Ações',
  fiis: 'FIIs',
  etfs: 'ETFs',
  criptomoedas: 'Criptomoedas',
  outros: 'Outros'
};

export default function History() {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [monthlyHistory, setMonthlyHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 2020 + 1 }, (_, i) => 2020 + i);

  const fetchData = async () => {
    try {
      const response = await axios.get(`${API}/history/monthly?year=${selectedYear}`);
      const sorted = response.data.sort((a, b) => b.month - a.month);
      setMonthlyHistory(sorted);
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

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  const calculateGrowth = (currentIndex) => {
    if (currentIndex >= monthlyHistory.length - 1) return { value: 0, percent: 0 };
    
    const current = monthlyHistory[currentIndex];
    const previous = monthlyHistory[currentIndex + 1];
    
    const growth = current.total_current - previous.total_current - current.monthly_contribution;
    const growthPercent = (growth / previous.total_current) * 100;
    
    return { value: growth, percent: growthPercent };
  };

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
          <p className="text-slate-400 mt-2">Evolução patrimonial mês a mês baseada nas transações</p>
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

      {/* Summary Cards */}
      {monthlyHistory.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Inicial</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory[monthlyHistory.length - 1]?.total_current || 0)}
              </div>
              <p className="text-xs text-slate-500 mt-1">{MONTHS_PT[monthlyHistory[monthlyHistory.length - 1]?.month - 1]}</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Atual</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory[0]?.total_current || 0)}
              </div>
              <p className="text-xs text-slate-500 mt-1">{MONTHS_PT[monthlyHistory[0]?.month - 1]}</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Aportes Totais</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-[#a3e635] currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory.reduce((sum, m) => sum + m.monthly_contribution, 0))}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Evolução</CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-xl font-black currency ${
                monthlyHistory[0]?.total_gain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
              }`} style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory[0]?.total_gain || 0)}
              </div>
              <p className={`text-xs mt-1 flex items-center gap-1 ${
                monthlyHistory[0]?.total_gain_percent >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
              }`}>
                {monthlyHistory[0]?.total_gain_percent >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {monthlyHistory[0]?.total_gain_percent?.toFixed(2)}%
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Monthly Evolution */}
      {monthlyHistory.length > 0 ? (
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Evolução Mensal - {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {monthlyHistory.map((monthData, index) => {
                const growth = calculateGrowth(index);
                return (
                  <AccordionItem key={monthData.month_key} value={monthData.month_key} className="border-white/5">
                    <AccordionTrigger className="hover:no-underline hover:bg-white/5 px-4 rounded-lg">
                      <div className="flex justify-between items-center w-full pr-4">
                        <div className="flex items-center gap-4">
                          <div className="w-32">
                            <span className="font-bold text-white">{MONTHS_PT[monthData.month - 1]}</span>
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-slate-400">Patrimônio</div>
                            <div className="font-semibold text-white currency text-sm">{formatCurrency(monthData.total_current)}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <div className="text-sm text-slate-400">Aporte</div>
                            <div className="font-semibold text-[#a3e635] currency text-sm">{formatCurrency(monthData.monthly_contribution)}</div>
                          </div>
                          {index < monthlyHistory.length - 1 && (
                            <div className="text-right">
                              <div className="text-sm text-slate-400">Crescimento</div>
                              <div className={`font-semibold text-sm flex items-center gap-1 ${
                                growth.value >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                              }`}>
                                {growth.value >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                                {growth.percent.toFixed(2)}%
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4">
                      <div className="mt-4 overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="border-white/5 hover:bg-transparent">
                              <TableHead className="text-slate-400 text-xs">Ativo</TableHead>
                              <TableHead className="text-slate-400 text-xs">Categoria</TableHead>
                              <TableHead className="text-slate-400 text-xs text-right">Qtd</TableHead>
                              <TableHead className="text-slate-400 text-xs text-right">PM</TableHead>
                              <TableHead className="text-slate-400 text-xs text-right">PM c/ Div</TableHead>
                              <TableHead className="text-slate-400 text-xs text-right">Preço Atual</TableHead>
                              <TableHead className="text-slate-400 text-xs text-right">Valor</TableHead>
                              <TableHead className="text-slate-400 text-xs text-right">% Carteira</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {monthData.assets.map(asset => (
                              <TableRow key={asset.asset_id} className="border-white/5 text-xs">
                                <TableCell className="font-medium text-white">{asset.asset_name}</TableCell>
                                <TableCell className="text-slate-400">{CATEGORY_NAMES[asset.category]}</TableCell>
                                <TableCell className="text-right text-slate-300">{asset.quantity.toFixed(4)}</TableCell>
                                <TableCell className="text-right text-slate-300 currency">{formatCurrency(asset.avg_price)}</TableCell>
                                <TableCell className="text-right text-[#34d399] currency">{formatCurrency(asset.avg_price_with_dividends)}</TableCell>
                                <TableCell className="text-right text-slate-300 currency">{formatCurrency(asset.current_price)}</TableCell>
                                <TableCell className="text-right font-semibold text-white currency">{formatCurrency(asset.total_value)}</TableCell>
                                <TableCell className="text-right text-slate-300">{asset.percentage_of_portfolio.toFixed(2)}%</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Calendar className="h-16 w-16 text-slate-600 mb-4" />
            <p className="text-slate-400 text-lg mb-2">Nenhuma transação encontrada</p>
            <p className="text-slate-500 text-sm">Adicione transações nas páginas de ativos para visualizar o histórico</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
