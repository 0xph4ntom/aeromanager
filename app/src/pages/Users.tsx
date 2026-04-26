import { useEffect, useState } from 'react';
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
import { Search, Plus, Upload, Pencil, Trash2, Eye, CheckCircle, XCircle } from 'lucide-react';

export default function Users() {
  const { t } = useLanguage();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [viewUser, setViewUser] = useState<any>(null);
  const [form, setForm] = useState<any>({
    username: '', email: '', password: '', first_name: '', last_name: '', id_number: '',
    role: 'customer', vat_number: '', address: '', employee_code: '', is_active: true,
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await api.get('/users');
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSearch = async () => {
    if (!search.trim()) {
      fetchUsers();
      return;
    }
    setLoading(true);
    try {
      const data = await api.get(`/users/search?q=${encodeURIComponent(search)}`);
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm({
      username: '', email: '', password: '', first_name: '', last_name: '', id_number: '',
      role: 'customer', vat_number: '', address: '', employee_code: '', is_active: true,
    });
    setEditingUser(null);
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (u: any) => {
    setEditingUser(u);
    setForm({
      username: u.username,
      email: u.email,
      password: '',
      first_name: u.first_name,
      last_name: u.last_name,
      id_number: u.id_number,
      role: u.role,
      vat_number: u.vat_number || '',
      address: u.address || '',
      employee_code: u.employee_code || '',
      is_active: u.is_active,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const payload: any = {
      email: form.email,
      first_name: form.first_name,
      last_name: form.last_name,
      is_active: form.is_active,
    };
    if (form.password) payload.password = form.password;
    if (form.role === 'customer') {
      payload.vat_number = form.vat_number;
      payload.address = form.address;
    } else {
      payload.employee_code = form.employee_code;
    }
    try {
      await api.put(`/users/${editingUser.id}`, payload);
      setDialogOpen(false);
      resetForm();
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/auth/register', form);
      setDialogOpen(false);
      resetForm();
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm(t('confirm') + '?')) return;
    try {
      await api.delete(`/users/${id}`);
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadFile('/users/import', file);
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-2xl font-bold text-slate-900">{t('user_management')}</h2>
          <div className="flex flex-wrap gap-2">
            <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4 mr-1" /> {t('create_user')}
            </Button>
            <Label className="cursor-pointer">
              <div className="inline-flex items-center justify-center rounded-md text-sm font-medium h-9 px-4 py-2 bg-slate-100 text-slate-900 hover:bg-slate-200 transition-colors">
                <Upload className="h-4 w-4 mr-1" /> {t('import_users')}
              </div>
              <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImport} />
            </Label>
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
        ) : users.length === 0 ? (
          <div className="text-slate-500 text-center py-12">{t('no_users')}</div>
        ) : (
          <div className="grid gap-4">
            {users.map((u) => (
              <Card key={u.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-bold text-lg text-slate-900">{u.first_name} {u.last_name}</span>
                        <Badge className={u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}>
                          {u.is_active ? t('activate') : t('deactivate')}
                        </Badge>
                        <Badge variant="secondary">{t(u.role)}</Badge>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1 text-sm text-slate-600">
                        <div><span className="text-slate-400">{t('username')}:</span> {u.username}</div>
                        <div><span className="text-slate-400">{t('email')}:</span> {u.email}</div>
                        <div><span className="text-slate-400">{t('id_number')}:</span> {u.id_number}</div>
                        {u.role === 'customer' && (
                          <>
                            <div><span className="text-slate-400">{t('vat_number')}:</span> {u.vat_number || '-'}</div>
                            <div className="col-span-2"><span className="text-slate-400">{t('address')}:</span> {u.address || '-'}</div>
                          </>
                        )}
                        {u.role !== 'customer' && (
                          <div><span className="text-slate-400">{t('employee_code')}:</span> {u.employee_code || '-'}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => setViewUser(u)}>
                        <Eye className="h-4 w-4 mr-1" /> {t('details')}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openEdit(u)}>
                        <Pencil className="h-4 w-4 mr-1" /> {t('edit')}
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => handleDelete(u.id)}>
                        <Trash2 className="h-4 w-4 mr-1" /> {t('delete')}
                      </Button>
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
              <DialogTitle>{editingUser ? t('edit_user') : t('create_user')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={editingUser ? handleSubmit : handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('first_name')}</Label>
                  <Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>{t('last_name')}</Label>
                  <Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t('username')}</Label>
                <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required disabled={!!editingUser} />
              </div>
              <div className="space-y-2">
                <Label>{t('email')}</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>{t('id_number')}</Label>
                <Input value={form.id_number} onChange={(e) => setForm({ ...form, id_number: e.target.value })} required disabled={!!editingUser} />
              </div>
              {!editingUser && (
                <div className="space-y-2">
                  <Label>{t('password')}</Label>
                  <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                </div>
              )}
              <div className="space-y-2">
                <Label>{t('role')}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  disabled={!!editingUser}
                >
                  <option value="customer">{t('customer')}</option>
                  <option value="flight_manager">{t('flight_manager')}</option>
                  <option value="system_admin">{t('system_admin')}</option>
                </select>
              </div>
              {form.role === 'customer' ? (
                <>
                  <div className="space-y-2">
                    <Label>{t('vat_number')}</Label>
                    <Input value={form.vat_number} onChange={(e) => setForm({ ...form, vat_number: e.target.value })} required={!editingUser} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('address')}</Label>
                    <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required={!editingUser} />
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <Label>{t('employee_code')}</Label>
                  <Input value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} required={!editingUser} />
                </div>
              )}
              {editingUser && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  <Label htmlFor="is_active" className="mb-0">{t('is_active')}</Label>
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
        <Dialog open={!!viewUser} onOpenChange={() => setViewUser(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('details')}</DialogTitle>
            </DialogHeader>
            {viewUser && (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-4">
                  <div><span className="text-slate-400">{t('username')}:</span> {viewUser.username}</div>
                  <div><span className="text-slate-400">{t('email')}:</span> {viewUser.email}</div>
                  <div><span className="text-slate-400">{t('first_name')}:</span> {viewUser.first_name}</div>
                  <div><span className="text-slate-400">{t('last_name')}:</span> {viewUser.last_name}</div>
                  <div><span className="text-slate-400">{t('id_number')}:</span> {viewUser.id_number}</div>
                  <div><span className="text-slate-400">{t('role')}:</span> {t(viewUser.role)}</div>
                  <div><span className="text-slate-400">{t('status')}:</span> {viewUser.is_active ? <CheckCircle className="h-4 w-4 text-emerald-600 inline" /> : <XCircle className="h-4 w-4 text-red-600 inline" />}</div>
                  {viewUser.role === 'customer' && (
                    <>
                      <div><span className="text-slate-400">{t('vat_number')}:</span> {viewUser.vat_number || '-'}</div>
                      <div className="col-span-2"><span className="text-slate-400">{t('address')}:</span> {viewUser.address || '-'}</div>
                    </>
                  )}
                  {viewUser.role !== 'customer' && (
                    <div><span className="text-slate-400">{t('employee_code')}:</span> {viewUser.employee_code || '-'}</div>
                  )}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewUser(null)}>{t('close')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
