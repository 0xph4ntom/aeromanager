import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api, uploadFile } from '@/lib/api';
import Layout from '@/components/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plane, Search, Plus, Upload, Pencil, Trash2, Eye, Armchair } from 'lucide-react';

export default function Flights() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [flights, setFlights] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFlight, setEditingFlight] = useState<any>(null);
  const [viewFlight, setViewFlight] = useState<any>(null);
  const [form, setForm] = useState<any>({
    flight_number: '',
    aircraft: '',
    flight_date: '',
    flight_time: '',
    total_seats: '',
    num_rows: '',
    seats_per_row: '',
    business_rows: '',
    status: 'CREATED',
  });

  const isManager = user?.role === 'flight_manager' || user?.role === 'system_admin';
  const isCustomer = user?.role === 'customer';

  const fetchFlights = async () => {
    setLoading(true);
    try {
      const data = await api.get('/flights');
      setFlights(data.flights || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFlights();
  }, []);

  const handleSearch = async () => {
    if (!search.trim()) {
      fetchFlights();
      return;
    }
    setLoading(true);
    try {
      const data = await api.get(`/flights/search?q=${encodeURIComponent(search)}`);
      setFlights(data.flights || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm({
      flight_number: '',
      aircraft: '',
      flight_date: '',
      flight_time: '',
      total_seats: '',
      num_rows: '',
      seats_per_row: '',
      business_rows: '',
      status: 'CREATED',
    });
    setEditingFlight(null);
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (flight: any) => {
    setEditingFlight(flight);
    setForm({
      flight_number: flight.flight_number,
      aircraft: flight.aircraft,
      flight_date: flight.flight_date,
      flight_time: flight.flight_time,
      total_seats: flight.total_seats,
      num_rows: flight.num_rows,
      seats_per_row: flight.seats_per_row,
      business_rows: flight.business_rows,
      status: flight.status,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingFlight) {
        await api.put(`/flights/${editingFlight.id}`, form);
      } else {
        await api.post('/flights', form);
      }
      setDialogOpen(false);
      resetForm();
      fetchFlights();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm(t('confirm') + '?')) return;
    try {
      await api.delete(`/flights/${id}`);
      fetchFlights();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadFile('/flights/import', file);
      fetchFlights();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'CREATED': return 'bg-blue-100 text-blue-700';
      case 'STAFFED': return 'bg-emerald-100 text-emerald-700';
      case 'COMPLETED': return 'bg-slate-100 text-slate-700';
      case 'CANCELLED': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const statusOptions = (current: string) => {
    switch (current) {
      case 'CREATED': return ['CREATED', 'STAFFED', 'CANCELLED'];
      case 'STAFFED': return ['STAFFED', 'COMPLETED', 'CANCELLED'];
      default: return [current];
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-2xl font-bold text-slate-900">{t('flights')}</h2>
          <div className="flex flex-wrap gap-2">
            {isManager && (
              <>
                <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="h-4 w-4 mr-1" /> {t('create_flight')}
                </Button>
                <Label className="cursor-pointer">
                  <div className="inline-flex items-center justify-center rounded-md text-sm font-medium h-9 px-4 py-2 bg-slate-100 text-slate-900 hover:bg-slate-200 transition-colors">
                    <Upload className="h-4 w-4 mr-1" /> {t('import_flights')}
                  </div>
                  <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImport} />
                </Label>
              </>
            )}
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2">
          <Input
            placeholder={`${t('search')}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="max-w-sm"
          />
          <Button variant="outline" onClick={handleSearch}>
            <Search className="h-4 w-4" />
          </Button>
        </div>

        {loading ? (
          <div className="text-slate-500">{t('loading')}</div>
        ) : flights.length === 0 ? (
          <div className="text-slate-500 text-center py-12">{t('no_flights')}</div>
        ) : (
          <div className="grid gap-4">
            {flights.map((flight) => (
              <Card key={flight.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Plane className="h-5 w-5 text-blue-600" />
                        <span className="font-bold text-lg text-slate-900">{flight.flight_number}</span>
                        <Badge className={statusColor(flight.status)}>{t(flight.status.toLowerCase())}</Badge>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-sm text-slate-600">
                        <div><span className="text-slate-400">{t('aircraft')}:</span> {flight.aircraft}</div>
                        <div><span className="text-slate-400">{t('flight_date')}:</span> {flight.flight_date}</div>
                        <div><span className="text-slate-400">{t('flight_time')}:</span> {flight.flight_time}</div>
                        <div><span className="text-slate-400">{t('total_seats')}:</span> {flight.total_seats}</div>
                        {!isCustomer && (
                          <>
                            <div><span className="text-slate-400">{t('num_rows')}:</span> {flight.num_rows}</div>
                            <div><span className="text-slate-400">{t('seats_per_row')}:</span> {flight.seats_per_row}</div>
                            <div><span className="text-slate-400">{t('business_rows')}:</span> {flight.business_rows}</div>
                            <div><span className="text-slate-400">{t('available_seats')}:</span> {flight.available_seats}</div>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => setViewFlight(flight)}>
                        <Eye className="h-4 w-4 mr-1" /> {t('details')}
                      </Button>
                      <Link to={`/seatmap/${flight.id}`}>
                        <Button variant="outline" size="sm">
                          <Armchair className="h-4 w-4 mr-1" /> {t('seats')}
                        </Button>
                      </Link>
                      {isManager && (
                        <>
                          <Button variant="outline" size="sm" onClick={() => openEdit(flight)}>
                            <Pencil className="h-4 w-4 mr-1" /> {t('edit')}
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => handleDelete(flight.id)}>
                            <Trash2 className="h-4 w-4 mr-1" /> {t('delete')}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingFlight ? t('edit_flight') : t('create_flight')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>{t('flight_number')}</Label>
                <Input value={form.flight_number} onChange={(e) => setForm({ ...form, flight_number: e.target.value })} required disabled={!!editingFlight} />
              </div>
              <div className="space-y-2">
                <Label>{t('aircraft')}</Label>
                <Input value={form.aircraft} onChange={(e) => setForm({ ...form, aircraft: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('flight_date')}</Label>
                  <Input type="date" value={form.flight_date} onChange={(e) => setForm({ ...form, flight_date: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>{t('flight_time')}</Label>
                  <Input type="time" value={form.flight_time} onChange={(e) => setForm({ ...form, flight_time: e.target.value })} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('num_rows')}</Label>
                  <Input type="number" value={form.num_rows} onChange={(e) => setForm({ ...form, num_rows: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>{t('seats_per_row')}</Label>
                  <Input type="number" value={form.seats_per_row} onChange={(e) => setForm({ ...form, seats_per_row: e.target.value })} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('business_rows')}</Label>
                  <Input type="number" value={form.business_rows} onChange={(e) => setForm({ ...form, business_rows: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>{t('total_seats')}</Label>
                  <Input type="number" value={form.total_seats} onChange={(e) => setForm({ ...form, total_seats: e.target.value })} required />
                </div>
              </div>
              {editingFlight && (
                <div className="space-y-2">
                  <Label>{t('status')}</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions(editingFlight.status).map((s) => (
                        <SelectItem key={s} value={s}>{t(s.toLowerCase())}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>{t('cancel')}</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700">{t('save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Dialog */}
        <Dialog open={!!viewFlight} onOpenChange={() => setViewFlight(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('flight_details')}</DialogTitle>
            </DialogHeader>
            {viewFlight && (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-4">
                  <div><span className="text-slate-400">{t('flight_number')}:</span> <span className="font-medium">{viewFlight.flight_number}</span></div>
                  <div><span className="text-slate-400">{t('status')}:</span> <Badge className={statusColor(viewFlight.status)}>{t(viewFlight.status.toLowerCase())}</Badge></div>
                  <div><span className="text-slate-400">{t('aircraft')}:</span> {viewFlight.aircraft}</div>
                  <div><span className="text-slate-400">{t('flight_date')}:</span> {viewFlight.flight_date}</div>
                  <div><span className="text-slate-400">{t('flight_time')}:</span> {viewFlight.flight_time}</div>
                  <div><span className="text-slate-400">{t('total_seats')}:</span> {viewFlight.total_seats}</div>
                  <div><span className="text-slate-400">{t('available_seats')}:</span> {viewFlight.available_seats}</div>
                  <div><span className="text-slate-400">{t('occupied_seats')}:</span> {viewFlight.occupied_seats}</div>
                  {!isCustomer && (
                    <>
                      <div><span className="text-slate-400">{t('num_rows')}:</span> {viewFlight.num_rows}</div>
                      <div><span className="text-slate-400">{t('seats_per_row')}:</span> {viewFlight.seats_per_row}</div>
                      <div><span className="text-slate-400">{t('business_rows')}:</span> {viewFlight.business_rows}</div>
                    </>
                  )}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewFlight(null)}>{t('close')}</Button>
              <Link to={`/seatmap/${viewFlight?.id}`}>
                <Button className="bg-blue-600 hover:bg-blue-700"><Armchair className="h-4 w-4 mr-1" /> {t('seats')}</Button>
              </Link>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
