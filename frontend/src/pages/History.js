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
      // Sort by month descending (most recent first)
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
      <div className=\"flex items-center justify-center h-full\">
        <div className=\"animate-spin rounded-full h-12 w-12 border-b-2 border-[#a3e635]\"></div>
      </div>
    );
  }

  return (
    <div className=\"space-y-6 animate-fade-in\">
      {/* Header */}
      <div className=\"flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4\">
        <div>
          <h1 className=\"text-4xl md:text-5xl font-black text-white tracking-tight\" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Histórico
          </h1>
          <p className=\"text-slate-400 mt-2\">Evolução patrimonial mês a mês baseada nas transações</p>
        </div>
        <div className=\"flex items-center gap-4\">
          <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
            <SelectTrigger className=\"bg-slate-950/50 border-white/10 text-white w-[140px]\">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className=\"bg-slate-950 border-white/10 text-white\">
              {years.map(year => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary Cards */}
      {monthlyHistory.length > 0 && (
        <div className=\"grid grid-cols-1 md:grid-cols-4 gap-6\">
          <Card className=\"bg-gradient-to-br from-slate-900 to-slate-950 border-white/5\">
            <CardHeader className=\"pb-3\">
              <CardTitle className=\"text-sm font-medium text-slate-400\">Patrimônio Inicial</CardTitle>
            </CardHeader>
            <CardContent>
              <div className=\"text-xl font-black text-white currency\" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory[monthlyHistory.length - 1]?.total_current || 0)}
              </div>
              <p className=\"text-xs text-slate-500 mt-1\">{MONTHS_PT[monthlyHistory[monthlyHistory.length - 1]?.month - 1]}</p>
            </CardContent>
          </Card>
          <Card className=\"bg-gradient-to-br from-slate-900 to-slate-950 border-white/5\">
            <CardHeader className=\"pb-3\">
              <CardTitle className=\"text-sm font-medium text-slate-400\">Patrimônio Atual</CardTitle>
            </CardHeader>
            <CardContent>
              <div className=\"text-xl font-black text-white currency\" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory[0]?.total_current || 0)}
              </div>
              <p className=\"text-xs text-slate-500 mt-1\">{MONTHS_PT[monthlyHistory[0]?.month - 1]}</p>
            </CardContent>
          </Card>
          <Card className=\"bg-gradient-to-br from-slate-900 to-slate-950 border-white/5\">
            <CardHeader className=\"pb-3\">
              <CardTitle className=\"text-sm font-medium text-slate-400\">Aportes Totais</CardTitle>
            </CardHeader>
            <CardContent>
              <div className=\"text-xl font-black text-[#a3e635] currency\" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(monthlyHistory.reduce((sum, m) => sum + m.monthly_contribution, 0))}
              </div>
            </CardContent>
          </Card>
          <Card className=\"bg-gradient-to-br from-slate-900 to-slate-950 border-white/5\">
            <CardHeader className=\"pb-3\">
              <CardTitle className=\"text-sm font-medium text-slate-400\">Evolução</CardTitle>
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
        <Card className=\"bg-gradient-to-br from-slate-900 to-slate-950 border-white/5\">
          <CardHeader>
            <CardTitle className=\"text-xl font-bold text-white\" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Evolução Mensal - {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type=\"single\" collapsible className=\"w-full\">
              {monthlyHistory.map((monthData, index) => {
                const growth = calculateGrowth(index);
                return (
                  <AccordionItem key={monthData.month_key} value={monthData.month_key} className=\"border-white/5\">
                    <AccordionTrigger className=\"hover:no-underline hover:bg-white/5 px-4 rounded-lg\">
                      <div className=\"flex justify-between items-center w-full pr-4\">
                        <div className=\"flex items-center gap-4\">
                          <div className=\"w-32\">
                            <span className=\"font-bold text-white\">{MONTHS_PT[monthData.month - 1]}</span>
                          </div>
                          <div className=\"text-right\">
                            <div className=\"text-sm text-slate-400\">Patrimônio</div>
                            <div className=\"font-semibold text-white currency text-sm\">{formatCurrency(monthData.total_current)}</div>
                          </div>
                        </div>
                        <div className=\"flex items-center gap-6\">
                          <div className=\"text-right\">
                            <div className=\"text-sm text-slate-400\">Aporte</div>
                            <div className=\"font-semibold text-[#a3e635] currency text-sm\">{formatCurrency(monthData.monthly_contribution)}</div>
                          </div>
                          {index < monthlyHistory.length - 1 && (
                            <div className=\"text-right\">
                              <div className=\"text-sm text-slate-400\">Crescimento</div>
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
                    <AccordionContent className=\"px-4 pb-4\">
                      <div className=\"mt-4 overflow-x-auto\">
                        <Table>
                          <TableHeader>
                            <TableRow className=\"border-white/5 hover:bg-transparent\">
                              <TableHead className=\"text-slate-400 text-xs\">Ativo</TableHead>
                              <TableHead className=\"text-slate-400 text-xs\">Categoria</TableHead>
                              <TableHead className=\"text-slate-400 text-xs text-right\">Qtd</TableHead>
                              <TableHead className=\"text-slate-400 text-xs text-right\">PM</TableHead>
                              <TableHead className=\"text-slate-400 text-xs text-right\">PM c/ Div</TableHead>
                              <TableHead className=\"text-slate-400 text-xs text-right\">Preço Atual</TableHead>
                              <TableHead className=\"text-slate-400 text-xs text-right\">Valor</TableHead>
                              <TableHead className=\"text-slate-400 text-xs text-right\">% Carteira</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {monthData.assets.map(asset => (
                              <TableRow key={asset.asset_id} className=\"border-white/5 text-xs\">
                                <TableCell className=\"font-medium text-white\">{asset.asset_name}</TableCell>
                                <TableCell className=\"text-slate-400\">{CATEGORY_NAMES[asset.category]}</TableCell>
                                <TableCell className=\"text-right text-slate-300\">{asset.quantity.toFixed(4)}</TableCell>
                                <TableCell className=\"text-right text-slate-300 currency\">{formatCurrency(asset.avg_price)}</TableCell>
                                <TableCell className=\"text-right text-[#34d399] currency\">{formatCurrency(asset.avg_price_with_dividends)}</TableCell>
                                <TableCell className=\"text-right text-slate-300 currency\">{formatCurrency(asset.current_price)}</TableCell>
                                <TableCell className=\"text-right font-semibold text-white currency\">{formatCurrency(asset.total_value)}</TableCell>
                                <TableCell className=\"text-right text-slate-300\">{asset.percentage_of_portfolio.toFixed(2)}%</TableCell>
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
        <Card className=\"bg-gradient-to-br from-slate-900 to-slate-950 border-white/5\">
          <CardContent className=\"flex flex-col items-center justify-center py-12\">
            <Calendar className=\"h-16 w-16 text-slate-600 mb-4\" />
            <p className=\"text-slate-400 text-lg mb-2\">Nenhuma transação encontrada</p>
            <p className=\"text-slate-500 text-sm\">Adicione transações nas páginas de ativos para visualizar o histórico</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
import { Calendar, TrendingUp, TrendingDown, Download, Plus, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MONTHS = [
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
  const [snapshots, setSnapshots] = useState([]);
  const [portfolioSnapshots, setPortfolioSnapshots] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contributionDialogOpen, setContributionDialogOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(1);
  const [contribution, setContribution] = useState('');

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 2020 + 1 }, (_, i) => 2020 + i);

  const fetchData = async () => {
    try {
      const [snapshotsRes, portfolioRes, assetsRes] = await Promise.all([
        axios.get(`${API}/snapshots/monthly?year=${selectedYear}`),
        axios.get(`${API}/snapshots/portfolio?year=${selectedYear}`),
        axios.get(`${API}/assets`)
      ]);
      setSnapshots(snapshotsRes.data);
      setPortfolioSnapshots(portfolioRes.data);
      setAssets(assetsRes.data);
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

  const handleCreateSnapshot = async (month) => {
    try {
      await axios.post(`${API}/snapshots/create-monthly?year=${selectedYear}&month=${month}`);
      toast.success('Snapshot criado com sucesso!');
      fetchData();
    } catch (error) {
      console.error('Error creating snapshot:', error);
      toast.error('Erro ao criar snapshot');
    }
  };

  const handleUpdateContribution = async () => {
    try {
      await axios.put(
        `${API}/snapshots/monthly-contribution?year=${selectedYear}&month=${selectedMonth}&contribution=${parseFloat(contribution)}`
      );
      toast.success('Aporte atualizado com sucesso!');
      setContributionDialogOpen(false);
      setContribution('');
      fetchData();
    } catch (error) {
      console.error('Error updating contribution:', error);
      toast.error('Erro ao atualizar aporte');
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  const getAssetName = (assetId) => {
    const asset = assets.find(a => a.id === assetId);
    return asset ? asset.name : 'Desconhecido';
  };

  const getAssetCategory = (assetId) => {
    const asset = assets.find(a => a.id === assetId);
    return asset ? CATEGORY_NAMES[asset.category] : '';
  };

  const getSnapshotByMonth = (month) => {
    return snapshots.filter(s => s.month === month);
  };

  const getPortfolioByMonth = (month) => {
    return portfolioSnapshots.find(p => p.month === month);
  };

  const calculateGrowth = (currentMonth) => {
    const current = getPortfolioByMonth(currentMonth);
    const previous = getPortfolioByMonth(currentMonth - 1);
    
    if (!current || !previous) return { value: 0, percent: 0 };
    
    const growth = current.total_current - previous.total_current - (current.monthly_contribution || 0);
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

      {/* Summary Cards */}
      {portfolioSnapshots.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Inicial</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(portfolioSnapshots[0]?.total_current || 0)}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Patrimônio Final</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(portfolioSnapshots[portfolioSnapshots.length - 1]?.total_current || 0)}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Aportes Totais</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-[#a3e635] currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {formatCurrency(portfolioSnapshots.reduce((sum, p) => sum + (p.monthly_contribution || 0), 0))}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-400">Snapshots</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-black text-white" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {portfolioSnapshots.length} meses
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Monthly Evolution */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Evolução Mensal - {selectedYear}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableHead className="text-slate-400 font-semibold">Mês</TableHead>
                  <TableHead className="text-slate-400 font-semibold text-right">Patrimônio</TableHead>
                  <TableHead className="text-slate-400 font-semibold text-right">Aporte</TableHead>
                  <TableHead className="text-slate-400 font-semibold text-right">Crescimento</TableHead>
                  <TableHead className="text-slate-400 font-semibold text-right">%</TableHead>
                  <TableHead className="text-slate-400 font-semibold text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MONTHS.map((month, index) => {
                  const monthNum = index + 1;
                  const portfolio = getPortfolioByMonth(monthNum);
                  const growth = calculateGrowth(monthNum);
                  
                  return (
                    <TableRow key={monthNum} className="border-white/5 hover:bg-white/5">
                      <TableCell className="font-semibold text-white">{month}</TableCell>
                      <TableCell className="text-right currency font-semibold text-white">
                        {portfolio ? formatCurrency(portfolio.total_current) : '-'}
                      </TableCell>
                      <TableCell className="text-right currency text-[#a3e635]">
                        {portfolio ? formatCurrency(portfolio.monthly_contribution) : '-'}
                      </TableCell>
                      <TableCell className={`text-right currency font-semibold ${
                        growth.value >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                      }`}>
                        {portfolio && index > 0 ? formatCurrency(growth.value) : '-'}
                      </TableCell>
                      <TableCell className={`text-right font-semibold ${
                        growth.percent >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                      }`}>
                        {portfolio && index > 0 ? (
                          <span className="flex items-center justify-end gap-1">
                            {growth.percent >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                            {growth.percent.toFixed(2)}%
                          </span>
                        ) : '-'}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          {!portfolio ? (
                            <Button
                              size="sm"
                              onClick={() => handleCreateSnapshot(monthNum)}
                              className="bg-[#a3e635]/10 text-[#a3e635] hover:bg-[#a3e635]/20 text-xs"
                              data-testid={`create-snapshot-${monthNum}`}
                            >
                              <Plus size={14} className="mr-1" />
                              Criar
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedMonth(monthNum);
                                setContribution(portfolio.monthly_contribution?.toString() || '');
                                setContributionDialogOpen(true);
                              }}
                              className="text-slate-400 hover:text-[#a3e635] hover:bg-[#a3e635]/10 text-xs"
                              data-testid={`edit-contribution-${monthNum}`}
                            >
                              Aporte
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Assets Detail by Month */}
      {MONTHS.map((month, index) => {
        const monthNum = index + 1;
        const monthSnapshots = getSnapshotByMonth(monthNum);
        
        if (monthSnapshots.length === 0) return null;
        
        return (
          <Card key={monthNum} className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
            <CardHeader>
              <CardTitle className="text-lg font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
                {month} - Detalhamento por Ativo
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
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
                    {monthSnapshots.map(snapshot => (
                      <TableRow key={snapshot.id} className="border-white/5 text-xs">
                        <TableCell className="font-medium text-white">{getAssetName(snapshot.asset_id)}</TableCell>
                        <TableCell className="text-slate-400">{getAssetCategory(snapshot.asset_id)}</TableCell>
                        <TableCell className="text-right text-slate-300">{snapshot.quantity}</TableCell>
                        <TableCell className="text-right text-slate-300 currency">{formatCurrency(snapshot.avg_price)}</TableCell>
                        <TableCell className="text-right text-[#34d399] currency">{formatCurrency(snapshot.avg_price_with_dividends)}</TableCell>
                        <TableCell className="text-right text-slate-300 currency">{formatCurrency(snapshot.current_price)}</TableCell>
                        <TableCell className="text-right font-semibold text-white currency">{formatCurrency(snapshot.total_value)}</TableCell>
                        <TableCell className="text-right text-slate-300">{snapshot.percentage_of_portfolio.toFixed(2)}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Contribution Dialog */}
      <Dialog open={contributionDialogOpen} onOpenChange={setContributionDialogOpen}>
        <DialogContent className="bg-slate-950 border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Informar Aporte - {MONTHS[selectedMonth - 1]}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">Valor do Aporte</Label>
              <Input
                type="number"
                step="0.01"
                value={contribution}
                onChange={(e) => setContribution(e.target.value)}
                className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-2"
                placeholder="1000.00"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setContributionDialogOpen(false)}
              className="border-white/10 text-slate-300 hover:bg-white/5"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleUpdateContribution}
              className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}