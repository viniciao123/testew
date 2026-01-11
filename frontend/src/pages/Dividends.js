import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, TrendingUp, DollarSign, Calendar, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DIVIDEND_TYPES = {
  dividendo: 'Dividendo',
  jcp: 'JCP',
  amortizacao: 'Amortização',
  rendimento: 'Rendimento'
};

export default function Dividends() {
  const [dividends, setDividends] = useState([]);
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [dividendToDelete, setDividendToDelete] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formData, setFormData] = useState({
    asset_id: '',
    date: new Date().toISOString().split('T')[0],
    amount: '',
    dividend_type: 'dividendo',
    notes: ''
  });

  const years = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i + 5);

  const fetchData = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedYear && selectedYear !== 'all') {
        params.append('year', selectedYear);
      } else if (startDate || endDate) {
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
      }

      const [dividendsRes, assetsRes, summaryRes] = await Promise.all([
        axios.get(`${API}/dividends?${params.toString()}`),
        axios.get(`${API}/assets`),
        axios.get(`${API}/dividends/summary?${params.toString()}`)
      ]);

      setDividends(dividendsRes.data);
      // Filter only acoes and fiis for dividends
      setAssets(assetsRes.data.filter(a => a.category === 'acoes' || a.category === 'fiis'));
      setSummary(summaryRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedYear, startDate, endDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        amount: parseFloat(formData.amount)
      };

      await axios.post(`${API}/dividends`, payload);
      toast.success('Dividendo registrado com sucesso!');
      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error saving dividend:', error);
      toast.error('Erro ao salvar dividendo');
    }
  };

  const handleDelete = async () => {
    try {
      await axios.delete(`${API}/dividends/${dividendToDelete.id}`);
      toast.success('Dividendo excluído com sucesso!');
      setDeleteDialogOpen(false);
      setDividendToDelete(null);
      fetchData();
    } catch (error) {
      console.error('Error deleting dividend:', error);
      toast.error('Erro ao excluir dividendo');
    }
  };

  const resetForm = () => {
    setFormData({
      asset_id: '',
      date: new Date().toISOString().split('T')[0],
      amount: '',
      dividend_type: 'dividendo',
      notes: ''
    });
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  const formatDate = (dateString) => {
    return new Date(dateString + 'T00:00:00').toLocaleDateString('pt-BR');
  };

  const getAssetName = (assetId) => {
    const asset = assets.find(a => a.id === assetId);
    return asset ? asset.name : 'Desconhecido';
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
            Dividendos
          </h1>
          <p className="text-slate-400 mt-2">Acompanhe seus proventos recebidos</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button
              data-testid="add-dividend-btn"
              className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold px-6 py-6 rounded-full shadow-lg shadow-[#a3e635]/20 transition-all hover:scale-105 active:scale-95"
            >
              <Plus size={18} className="mr-2" />
              Adicionar Dividendo
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-slate-950 border-white/10 text-white max-w-md" data-testid="dividend-dialog">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
                Novo Dividendo
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="asset_id" className="text-slate-300">Ativo *</Label>
                <Select value={formData.asset_id} onValueChange={(value) => setFormData({ ...formData, asset_id: value })} required>
                  <SelectTrigger className="bg-slate-950/50 border-white/10 text-white mt-1" data-testid="dividend-asset-select">
                    <SelectValue placeholder="Selecione o ativo" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-950 border-white/10 text-white">
                    {assets.map(asset => (
                      <SelectItem key={asset.id} value={asset.id}>{asset.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="date" className="text-slate-300">Data *</Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                    required
                    data-testid="dividend-date-input"
                  />
                </div>
                <div>
                  <Label htmlFor="amount" className="text-slate-300">Valor *</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                    required
                    data-testid="dividend-amount-input"
                    placeholder="100.00"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="dividend_type" className="text-slate-300">Tipo *</Label>
                <Select value={formData.dividend_type} onValueChange={(value) => setFormData({ ...formData, dividend_type: value })}>
                  <SelectTrigger className="bg-slate-950/50 border-white/10 text-white mt-1" data-testid="dividend-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-950 border-white/10 text-white">
                    {Object.entries(DIVIDEND_TYPES).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="notes" className="text-slate-300">Observações</Label>
                <Input
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                  data-testid="dividend-notes-input"
                  placeholder="Anotações..."
                />
              </div>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  className="border-white/10 text-slate-300 hover:bg-white/5"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold"
                  data-testid="save-dividend-btn"
                >
                  Adicionar
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1">
              <Label className="text-slate-300 mb-2 block">Filtrar por Ano</Label>
              <Select value={selectedYear.toString()} onValueChange={(value) => { setSelectedYear(value === 'all' ? 'all' : parseInt(value)); setStartDate(''); setEndDate(''); }}>
                <SelectTrigger className="bg-slate-950/50 border-white/10 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-white/10 text-white">
                  <SelectItem value="all">Todos os anos</SelectItem>
                  {years.map(year => (
                    <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label className="text-slate-300 mb-2 block">Data Inicial</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setSelectedYear('all'); }}
                className="bg-slate-950/50 border-white/10 text-white"
              />
            </div>
            <div className="flex-1">
              <Label className="text-slate-300 mb-2 block">Data Final</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setSelectedYear('all'); }}
                className="bg-slate-950/50 border-white/10 text-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-400">Total Recebido</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-[#34d399] currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(summary?.total || 0)}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-400">Quantidade</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-white" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {summary?.count || 0}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-400">Período</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-white">
              {selectedYear !== 'all' ? selectedYear : startDate && endDate ? `${formatDate(startDate)} - ${formatDate(endDate)}` : 'Todos'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dividends Table */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Histórico de Dividendos
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dividends.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-slate-400 font-semibold">Data</TableHead>
                    <TableHead className="text-slate-400 font-semibold">Ativo</TableHead>
                    <TableHead className="text-slate-400 font-semibold">Tipo</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-right">Valor</TableHead>
                    <TableHead className="text-slate-400 font-semibold">Observações</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-center">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dividends.map((dividend) => (
                    <TableRow key={dividend.id} className="border-white/5 hover:bg-white/5">
                      <TableCell className="text-slate-300">{formatDate(dividend.date)}</TableCell>
                      <TableCell className="font-semibold text-white">{getAssetName(dividend.asset_id)}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#a3e635]/10 text-[#a3e635] text-xs font-medium">
                          {DIVIDEND_TYPES[dividend.dividend_type]}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-[#34d399] currency">
                        {formatCurrency(dividend.amount)}
                      </TableCell>
                      <TableCell className="text-slate-400 text-sm">{dividend.notes || '-'}</TableCell>
                      <TableCell className="text-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setDividendToDelete(dividend);
                            setDeleteDialogOpen(true);
                          }}
                          className="h-8 w-8 p-0 text-slate-400 hover:text-[#f43f5e] hover:bg-[#f43f5e]/10"
                          data-testid={`delete-dividend-${dividend.id}`}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-slate-400 text-lg mb-4">Nenhum dividendo registrado</p>
              <p className="text-slate-500 text-sm">Clique em "Adicionar Dividendo" para começar</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-slate-950 border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Confirmar Exclusão
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Tem certeza que deseja excluir este dividendo? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/10 text-slate-300 hover:bg-white/5">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-[#f43f5e] text-white hover:bg-[#f43f5e]/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}