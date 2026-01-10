import { useState, useEffect } from 'react';
import axios from 'axios';
import { History, Plus, Trash2, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const TransactionsModal = ({ asset, open, onOpenChange, onTransactionAdded }) => {
  const [transactions, setTransactions] = useState({});
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState(null);
  const [formData, setFormData] = useState({
    transaction_type: 'compra',
    date: new Date().toISOString().split('T')[0],
    quantity: '',
    price: '',
    notes: ''
  });

  const fetchTransactions = async () => {
    if (!asset) return;
    try {
      const response = await axios.get(`${API}/transactions/by-year/${asset.id}`);
      setTransactions(response.data);
    } catch (error) {
      console.error('Error fetching transactions:', error);
      toast.error('Erro ao carregar transações');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && asset) {
      fetchTransactions();
    }
  }, [open, asset]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        asset_id: asset.id,
        quantity: parseFloat(formData.quantity),
        price: parseFloat(formData.price)
      };

      await axios.post(`${API}/transactions`, payload);
      toast.success('Transação adicionada com sucesso!');
      setAddDialogOpen(false);
      resetForm();
      fetchTransactions();
      if (onTransactionAdded) onTransactionAdded();
    } catch (error) {
      console.error('Error saving transaction:', error);
      toast.error('Erro ao salvar transação');
    }
  };

  const handleDelete = async () => {
    try {
      await axios.delete(`${API}/transactions/${transactionToDelete.id}`);
      toast.success('Transação excluída com sucesso!');
      setDeleteDialogOpen(false);
      setTransactionToDelete(null);
      fetchTransactions();
      if (onTransactionAdded) onTransactionAdded();
    } catch (error) {
      console.error('Error deleting transaction:', error);
      toast.error('Erro ao excluir transação');
    }
  };

  const resetForm = () => {
    setFormData({
      transaction_type: 'compra',
      date: new Date().toISOString().split('T')[0],
      quantity: '',
      price: '',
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

  const sortedYears = Object.keys(transactions).sort((a, b) => b - a);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-slate-950 border-white/10 text-white max-w-4xl max-h-[80vh] overflow-y-auto" data-testid="transactions-modal">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
                  Histórico de Transações
                </DialogTitle>
                <p className="text-sm text-slate-400 mt-1">{asset?.name}</p>
              </div>
              <Button
                onClick={() => setAddDialogOpen(true)}
                className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold px-4 py-2 rounded-full"
                data-testid="add-transaction-btn"
              >
                <Plus size={16} className="mr-2" />
                Nova Transação
              </Button>
            </div>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#a3e635]"></div>
            </div>
          ) : sortedYears.length > 0 ? (
            <Tabs defaultValue={sortedYears[0]} className="w-full">
              <TabsList className="bg-slate-900 border-white/10">
                {sortedYears.map(year => (
                  <TabsTrigger key={year} value={year} className="data-[state=active]:bg-[#a3e635] data-[state=active]:text-[#020617]">
                    {year}
                  </TabsTrigger>
                ))}
              </TabsList>

              {sortedYears.map(year => (
                <TabsContent key={year} value={year} className="mt-4">
                  <div className="space-y-3">
                    {transactions[year].map(transaction => (
                      <div
                        key={transaction.id}
                        className={`p-4 rounded-lg border transition-all hover:border-white/20 ${
                          transaction.transaction_type === 'compra'
                            ? 'bg-[#34d399]/5 border-[#34d399]/20'
                            : 'bg-[#f43f5e]/5 border-[#f43f5e]/20'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {transaction.transaction_type === 'compra' ? (
                              <ArrowUpCircle className="text-[#34d399]" size={24} />
                            ) : (
                              <ArrowDownCircle className="text-[#f43f5e]" size={24} />
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`font-bold uppercase text-sm ${
                                  transaction.transaction_type === 'compra' ? 'text-[#34d399]' : 'text-[#f43f5e]'
                                }`}>
                                  {transaction.transaction_type}
                                </span>
                                <span className="text-slate-400 text-sm">•</span>
                                <span className="text-slate-300 text-sm">{formatDate(transaction.date)}</span>
                              </div>
                              <div className="mt-1 text-sm text-slate-400">
                                {transaction.quantity} unidades × {formatCurrency(transaction.price)} = {' '}
                                <span className="font-semibold text-white currency">{formatCurrency(transaction.quantity * transaction.price)}</span>
                              </div>
                              {transaction.notes && (
                                <p className="text-xs text-slate-500 mt-1">{transaction.notes}</p>
                              )}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setTransactionToDelete(transaction);
                              setDeleteDialogOpen(true);
                            }}
                            className="h-8 w-8 p-0 text-slate-400 hover:text-[#f43f5e] hover:bg-[#f43f5e]/10"
                            data-testid={`delete-transaction-${transaction.id}`}
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          ) : (
            <div className="text-center py-12">
              <History className="mx-auto h-12 w-12 text-slate-600 mb-4" />
              <p className="text-slate-400 text-lg mb-2">Nenhuma transação registrada</p>
              <p className="text-slate-500 text-sm">Clique em "Nova Transação" para adicionar</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Transaction Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="bg-slate-950 border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Nova Transação
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label className="text-slate-300">Tipo *</Label>
              <Select value={formData.transaction_type} onValueChange={(value) => setFormData({ ...formData, transaction_type: value })}>
                <SelectTrigger className="bg-slate-950/50 border-white/10 text-white mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-white/10 text-white">
                  <SelectItem value="compra">Compra</SelectItem>
                  <SelectItem value="venda">Venda</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300">Data *</Label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-300">Quantidade *</Label>
                <Input
                  type="number"
                  step="any"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                  required
                  placeholder="100"
                />
              </div>
              <div>
                <Label className="text-slate-300">Preço *</Label>
                <Input
                  type="number"
                  step="any"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                  required
                  placeholder="10.50"
                />
              </div>
            </div>
            <div>
              <Label className="text-slate-300">Observações</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="bg-slate-950/50 border-white/10 focus:border-[#a3e635]/50 text-white mt-1"
                placeholder="Anotações..."
              />
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddDialogOpen(false)}
                className="border-white/10 text-slate-300 hover:bg-white/5"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-[#a3e635] text-[#020617] hover:bg-[#bef264] font-semibold"
              >
                Adicionar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-slate-950 border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Confirmar Exclusão
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Tem certeza que deseja excluir esta transação? Esta ação não pode ser desfeita e irá recalcular o preço médio do ativo.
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
    </>
  );
};
