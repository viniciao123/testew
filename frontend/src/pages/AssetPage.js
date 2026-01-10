import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, RefreshCw, Trash2, Edit, TrendingUp, TrendingDown, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { TransactionsModal } from '@/components/TransactionsModal';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function AssetPage({ category, title }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [assetToDelete, setAssetToDelete] = useState(null);
  const [transactionsModalOpen, setTransactionsModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    quantity: '',
    avg_price: '',
    current_price: '',
    ticker: '',
    notes: ''
  });

  const fetchAssets = async () => {
    try {
      const response = await axios.get(`${API}/assets?category=${category}`);
      setAssets(response.data);
    } catch (error) {
      console.error('Error fetching assets:', error);
      toast.error('Erro ao carregar ativos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [category]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        category,
        quantity: parseFloat(formData.quantity),
        avg_price: parseFloat(formData.avg_price),
        current_price: formData.current_price ? parseFloat(formData.current_price) : null,
        ticker: formData.ticker || null,
        notes: formData.notes || null
      };

      if (editingAsset) {
        await axios.put(`${API}/assets/${editingAsset.id}`, payload);
        toast.success('Ativo atualizado com sucesso!');
      } else {
        await axios.post(`${API}/assets`, payload);
        toast.success('Ativo adicionado com sucesso!');
      }

      setDialogOpen(false);
      setEditingAsset(null);
      resetForm();
      fetchAssets();
    } catch (error) {
      console.error('Error saving asset:', error);
      toast.error('Erro ao salvar ativo');
    }
  };

  const handleEdit = (asset) => {
    setEditingAsset(asset);
    setFormData({
      name: asset.name,
      quantity: asset.quantity.toString(),
      avg_price: asset.avg_price.toString(),
      current_price: asset.current_price ? asset.current_price.toString() : '',
      ticker: asset.ticker || '',
      notes: asset.notes || ''
    });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    try {
      await axios.delete(`${API}/assets/${assetToDelete.id}`);
      toast.success('Ativo excluído com sucesso!');
      setDeleteDialogOpen(false);
      setAssetToDelete(null);
      fetchAssets();
    } catch (error) {
      console.error('Error deleting asset:', error);
      toast.error('Erro ao excluir ativo');
    }
  };

  const handleRefreshPrice = async (assetId) => {
    try {
      await axios.post(`${API}/assets/${assetId}/refresh-price`);
      toast.success('Cotação atualizada!');
      fetchAssets();
    } catch (error) {
      console.error('Error refreshing price:', error);
      toast.error('Erro ao atualizar cotação');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      quantity: '',
      avg_price: '',
      current_price: '',
      ticker: '',
      notes: ''
    });
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingAsset(null);
    resetForm();
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  const calculateGain = (asset) => {
    const currentPrice = asset.current_price || asset.avg_price;
    const invested = asset.quantity * asset.avg_price;
    const current = asset.quantity * currentPrice;
    const gain = current - invested;
    const gainPercent = (gain / invested) * 100;
    return { gain, gainPercent };
  };

  const totalInvested = assets.reduce((sum, asset) => sum + (asset.quantity * asset.avg_price), 0);
  const totalCurrent = assets.reduce((sum, asset) => sum + (asset.quantity * (asset.current_price || asset.avg_price)), 0);
  const totalGain = totalCurrent - totalInvested;
  const totalGainPercent = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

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
            {title}
          </h1>
          <p className="text-slate-400 mt-2">Gerencie seus ativos de {title.toLowerCase()}</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button
              onClick={() => handleDialogClose()}
              data-testid="add-asset-btn"
              className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold px-6 py-6 rounded-full shadow-lg shadow-[#a3e635]/20 transition-all hover:scale-105 active:scale-95"
            >
              <Plus size={18} className="mr-2" />
              Adicionar Ativo
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-slate-950 border-white/10 text-white max-w-md" data-testid="asset-dialog">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
                {editingAsset ? 'Editar Ativo' : 'Novo Ativo'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name" className="text-slate-300">Nome do Ativo *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                  required
                  data-testid="asset-name-input"
                  placeholder="Ex: Tesouro Selic 2027"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="quantity" className="text-slate-300">Quantidade *</Label>
                  <Input
                    id="quantity"
                    type="number"
                    step="any"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                    required
                    data-testid="asset-quantity-input"
                    placeholder="100"
                  />
                </div>
                <div>
                  <Label htmlFor="avg_price" className="text-slate-300">Preço Médio *</Label>
                  <Input
                    id="avg_price"
                    type="number"
                    step="any"
                    value={formData.avg_price}
                    onChange={(e) => setFormData({ ...formData, avg_price: e.target.value })}
                    className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                    required
                    data-testid="asset-avg-price-input"
                    placeholder="10.50"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="ticker" className="text-slate-300">Ticker (opcional)</Label>
                  <Input
                    id="ticker"
                    value={formData.ticker}
                    onChange={(e) => setFormData({ ...formData, ticker: e.target.value })}
                    className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                    data-testid="asset-ticker-input"
                    placeholder="ITSA4, BTC"
                  />
                  <p className="text-xs text-slate-500 mt-1">Para cotação automática</p>
                </div>
                <div>
                  <Label htmlFor="current_price" className="text-slate-300">Preço Atual</Label>
                  <Input
                    id="current_price"
                    type="number"
                    step="any"
                    value={formData.current_price}
                    onChange={(e) => setFormData({ ...formData, current_price: e.target.value })}
                    className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                    data-testid="asset-current-price-input"
                    placeholder="11.20"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="notes" className="text-slate-300">Observações</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1 resize-none"
                  rows={3}
                  data-testid="asset-notes-input"
                  placeholder="Anotações sobre este ativo..."
                />
              </div>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDialogClose}
                  className="border-white/10 text-slate-300 hover:bg-white/5"
                  data-testid="cancel-btn"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold"
                  data-testid="save-asset-btn"
                >
                  {editingAsset ? 'Atualizar' : 'Adicionar'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-400">Total Investido</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(totalInvested)}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-400">Valor Atual</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-white currency" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(totalCurrent)}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-400">Ganho/Perda</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-black currency ${
              totalGain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
            }`} style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              {formatCurrency(totalGain)}
            </div>
            <p className={`text-sm mt-1 flex items-center gap-1 ${
              totalGain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
            }`}>
              {totalGain >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {totalGainPercent.toFixed(2)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Assets Table */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950 border-white/5">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Ativos
          </CardTitle>
        </CardHeader>
        <CardContent>
          {assets.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-slate-400 font-semibold">Nome</TableHead>
                    <TableHead className="text-slate-400 font-semibold">Ticker</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-right">Quantidade</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-right">Preço Médio</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-right">Preço Atual</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-right">Valor Total</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-right">Ganho/Perda</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-center">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assets.map((asset) => {
                    const { gain, gainPercent } = calculateGain(asset);
                    const currentPrice = asset.current_price || asset.avg_price;
                    return (
                      <TableRow key={asset.id} className="border-white/5 hover:bg-white/5" data-testid={`asset-row-${asset.id}`}>
                        <TableCell className="font-semibold text-white">{asset.name}</TableCell>
                        <TableCell className="text-slate-300">
                          {asset.ticker ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#a3e635]/10 text-[#a3e635] text-xs font-mono">
                              {asset.ticker}
                            </span>
                          ) : (
                            <span className="text-slate-500 text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-slate-300 currency">{asset.quantity}</TableCell>
                        <TableCell className="text-right text-slate-300 currency">{formatCurrency(asset.avg_price)}</TableCell>
                        <TableCell className="text-right text-slate-300 currency">{formatCurrency(currentPrice)}</TableCell>
                        <TableCell className="text-right font-semibold text-white currency">
                          {formatCurrency(asset.quantity * currentPrice)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className={`font-semibold ${
                            gain >= 0 ? 'text-[#34d399]' : 'text-[#f43f5e]'
                          }`}>
                            <div className="currency">{formatCurrency(gain)}</div>
                            <div className="text-xs">({gainPercent.toFixed(2)}%)</div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedAsset(asset);
                                setTransactionsModalOpen(true);
                              }}
                              className="h-8 w-8 p-0 text-slate-400 hover:text-[#a3e635] hover:bg-[#a3e635]/10"
                              data-testid={`history-${asset.id}`}
                              title="Histórico"
                            >
                              <History size={16} />
                            </Button>
                            {asset.ticker && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleRefreshPrice(asset.id)}
                                className="h-8 w-8 p-0 text-slate-400 hover:text-[#a3e635] hover:bg-[#a3e635]/10"
                                data-testid={`refresh-${asset.id}`}
                                title="Atualizar cotação"
                              >
                                <RefreshCw size={16} />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleEdit(asset)}
                              className="h-8 w-8 p-0 text-slate-400 hover:text-[#6366f1] hover:bg-[#6366f1]/10"
                              data-testid={`edit-${asset.id}`}
                              title="Editar"
                            >
                              <Edit size={16} />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setAssetToDelete(asset);
                                setDeleteDialogOpen(true);
                              }}
                              className="h-8 w-8 p-0 text-slate-400 hover:text-[#f43f5e] hover:bg-[#f43f5e]/10"
                              data-testid={`delete-${asset.id}`}
                              title="Excluir"
                            >
                              <Trash2 size={16} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-slate-400 text-lg mb-4">Nenhum ativo cadastrado</p>
              <p className="text-slate-500 text-sm">Clique em "Adicionar Ativo" para começar</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-slate-950 border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Confirmar Exclusão
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Tem certeza que deseja excluir o ativo <span className="font-semibold text-white">{assetToDelete?.name}</span>?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/10 text-slate-300 hover:bg-white/5" data-testid="cancel-delete-btn">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-[#f43f5e] text-white hover:bg-[#f43f5e]/90"
              data-testid="confirm-delete-btn"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Transactions Modal */}
      <TransactionsModal
        asset={selectedAsset}
        open={transactionsModalOpen}
        onOpenChange={setTransactionsModalOpen}
        onTransactionAdded={fetchAssets}
      />
    </div>
  );
}