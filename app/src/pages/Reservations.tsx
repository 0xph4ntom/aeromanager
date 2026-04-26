import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Pencil, Trash2, Eye, Armchair } from 'lucide-react';

export default function Reservations() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [reservations, setReservations] = useState<any[]>([]);
  const [flights, setFlights] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingRes, setEditingRes] = useState<any>(null);
  const [viewRes, setViewRes] = useState<any>(null);
  const [form, setForm] = useState({ customer_id: '', flight_id: '', type: 'NORMAL' });
  const [searchFilters, setSearchFilters] = useState({
    date_from: '', date_to: '', last_name: '', id_number: '', flight_number: '', status: '',
  });

  const isManager = user?.role === 'flight_manager' || user?.role === 'system_admin';
  const isCustomer = user?.role === 'customer';

  const fetchData = async () => {
    setLoading(true);
    try {
      const resData = await api.get('/reservations');
      setReservations(resData.reservations || []);
      const fData = await api.get('/flights');
      setFlights(fData.flights || []);
      if (isManager) {
        const uData = await api.get('/users');
        setAllUsers(uData.users?.filter((u: any) => u.role === 'customer') || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(searchFilters).forEach(([k, v]) => { if (v) params.append(k, v); });
      const data = await api.get(`/reservations/search?${params.toString()}`);
      setReservations(data.reservations || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/reservations', form);
      setDialogOpen(false);
      setForm({ customer_id: '', flight_id: '', type: 'NORMAL' });
      fetchData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.put(`/reservations/${editingRes.id}`, { type: editingRes.type });
      setEditDialogOpen(false);
      setEditingRes(null);
      fetchData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCancel = async (id: number) => {
    if (!window.confirm(t('confirm') + '?')) return;
    try {
      await api.delete(`/reservations/${id}`);
      fetchData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'CREATED': return 'bg-blue-100 text-blue-700';
      case 'COMPLETED': return 'bg-slate-100 text-slate-700';
      case 'CANCELLED': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const typeColor = (type: string) => {
    switch (type) {
      case 'BUSINESS': return 'bg-purple-100 text-purple-700';
      case 'NORMAL': return 'bg-blue-100 text-blue-700';
      case 'ECONOMY': return 'bg-amber-100 text-amber-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-2xl font-bold text-slate-900">{t('reservations')}</h2>
          <div className="flex flex-wrap gap-2">
            {(isManager || isCustomer) && (
              <Button onClick={() => setDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4 mr-1" /> {t('create_reservation')}
              </Button>
            )}
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Search filters */}
        <Card className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {isManager && (
              <>
                <Input placeholder={t('flight_number')} value={searchFilters.flight_number} onChange={(e) => setSearchFilters({ ...searchFilters, flight_number: e.target.value })} />
                <Input placeholder={t('last_name')} value={searchFilters.last_name} onChange={(e) => setSearchFilters({ ...searchFilters, last_name: e.target.value })} />
                <Input placeholder={t('id_number')} value={searchFilters.id_number} onChange={(e) => setSearchFilters({ ...searchFilters, id_number: e.target.value })} />
              </>
            )}
            <Input type="date" placeholder={t('date')} value={searchFilters.date_from} onChange={(e) => setSearchFilters({ ...searchFilters, date_from: e.target.value })} />
            <Input type="date" placeholder={t('date')} value={searchFilters.date_to} onChange={(e) => setSearchFilters({ ...searchFilters, date_to: e.target.value })} />
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleSearch} className="flex-1">
                <Search className="h-4 w-4 mr-1" /> {t('search')}
              </Button>
              <Button variant="ghost" onClick={() => { setSearchFilters({ date_from: '', date_to: '', last_name: '', id_number: '', flight_number: '', status: '' }); fetchData(); }}>
                {t('all')}
              </Button>
            </div>
          </div>
        </Card>

        {loading ? (
          <div className="text-slate-500">{t('loading')}</div>
        ) : reservations.length === 0 ? (
          <div className="text-slate-500 text-center py-12">{t('no_reservations')}</div>
        ) : (
          <div className="grid gap-4">
            {reservations.map((r) => (
              <Card key={r.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-bold text-lg text-slate-900">{r.flight_number}</span>
                        <Badge className={statusColor(r.status)}>{t(r.status.toLowerCase())}</Badge>
                        <Badge className={typeColor(r.type)}>{t(r.type.toLowerCase())}</Badge>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-sm text-slate-600">
                        <div><span className="text-slate-400">{t('customer')}:</span> {r.first_name} {r.last_name}</div>
                        <div><span className="text-slate-400">{t('aircraft')}:</span> {r.aircraft}</div>
                        <div><span className="text-slate-400">{t('flight_date')}:</span> {r.flight_date}</div>
                        <div><span className="text-slate-400">{t('flight_time')}:</span> {r.flight_time}</div>
                        <div><span className="text-slate-400">{t('seat_row')}:</span> {r.seat_row ?? t('no_seat')}</div>
                        <div><span className="text-slate-400">{t('seat_column')}:</span> {r.seat_column ?? '-'}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => setViewRes(r)}>
                        <Eye className="h-4 w-4 mr-1" /> {t('details')}
                      </Button>
                      <Link to={`/seatmap/${r.flight_id}?reservation=${r.id}`}>
                        <Button variant="outline" size="sm">
                          <Armchair className="h-4 w-4 mr-1" /> {t('seats')}
                        </Button>
                      </Link>
                      {isManager && r.status === 'CREATED' && (
                        <Button variant="outline" size="sm" onClick={() => { setEditingRes(r); setEditDialogOpen(true); }}>
                          <Pencil className="h-4 w-4 mr-1" /> {t('edit')}
                        </Button>
                      )}
                      {r.status !== 'CANCELLED' && r.status !== 'COMPLETED' && (
                        (isManager || (isCustomer && r.customer_id === user?.id)) && (
                          <Button variant="destructive" size="sm" onClick={() => handleCancel(r.id)}>
                            <Trash2 className="h-4 w-4 mr-1" /> {t('cancel_reservation')}
                          </Button>
                        )
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('create_reservation')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              {isManager && (
                <div className="space-y-2">
                  <Label>{t('customer')}</Label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.customer_id}
                    onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                    required
                  >
                    <option value="">{t('select')}...</option>
                    {allUsers.map((u) => (
                      <option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.username})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-2">
                <Label>{t('flights')}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.flight_id}
                  onChange={(e) => setForm({ ...form, flight_id: e.target.value })}
                  required
                >
                  <option value="">{t('select')}...</option>
                  {flights.filter((f) => f.status !== 'COMPLETED' && f.status !== 'CANCELLED').map((f) => (
                    <option key={f.id} value={f.id}>{f.flight_number} — {f.flight_date} {f.flight_time}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>{t('type')}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  required
                >
                  <option value="BUSINESS">{t('business')}</option>
                  <option value="NORMAL">{t('normal')}</option>
                  <option value="ECONOMY">{t('economy')}</option>
                </select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>{t('cancel')}</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700">{t('save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Type Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('edit_reservation')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEdit} className="space-y-4">
              <div className="space-y-2">
                <Label>{t('type')}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={editingRes?.type || 'NORMAL'}
                  onChange={(e) => setEditingRes({ ...editingRes, type: e.target.value })}
                  required
                >
                  <option value="BUSINESS">{t('business')}</option>
                  <option value="NORMAL">{t('normal')}</option>
                  <option value="ECONOMY">{t('economy')}</option>
                </select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>{t('cancel')}</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700">{t('save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Dialog */}
        <Dialog open={!!viewRes} onOpenChange={() => setViewRes(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('reservation')}</DialogTitle>
            </DialogHeader>
            {viewRes && (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-4">
                  <div><span className="text-slate-400">{t('flight_number')}:</span> {viewRes.flight_number}</div>
                  <div><span className="text-slate-400">{t('status')}:</span> <Badge className={statusColor(viewRes.status)}>{t(viewRes.status.toLowerCase())}</Badge></div>
                  <div><span className="text-slate-400">{t('type')}:</span> <Badge className={typeColor(viewRes.type)}>{t(viewRes.type.toLowerCase())}</Badge></div>
                  <div><span className="text-slate-400">{t('customer')}:</span> {viewRes.first_name} {viewRes.last_name}</div>
                  <div><span className="text-slate-400">{t('flight_date')}:</span> {viewRes.flight_date}</div>
                  <div><span className="text-slate-400">{t('flight_time')}:</span> {viewRes.flight_time}</div>
                  <div><span className="text-slate-400">{t('seat_row')}:</span> {viewRes.seat_row ?? t('no_seat')}</div>
                  <div><span className="text-slate-400">{t('seat_column')}:</span> {viewRes.seat_column ?? '-'}</div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewRes(null)}>{t('close')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
