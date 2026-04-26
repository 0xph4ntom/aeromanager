import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { User, Save } from 'lucide-react';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();
  const [form, setForm] = useState<any>({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await api.get(`/users/${user?.id}`);
        const u = data.user;
        setForm({
          first_name: u.first_name,
          last_name: u.last_name,
          email: u.email,
          password: '',
          vat_number: u.vat_number || '',
          address: u.address || '',
          employee_code: u.employee_code || '',
        });
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (user?.id) fetchProfile();
  }, [user]);

  const update = (field: string, val: string) => setForm((f: any) => ({ ...f, [field]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const payload: any = {
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
    };
    if (form.password) payload.password = form.password;
    if (user?.role === 'customer') {
      payload.vat_number = form.vat_number;
      payload.address = form.address;
    } else {
      payload.employee_code = form.employee_code;
    }
    try {
      await api.put(`/users/${user?.id}`, payload);
      setMessage('Profile updated successfully');
      refreshUser();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="text-slate-500">{t('loading')}</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6">
        <h2 className="text-2xl font-bold text-slate-900">{t('my_account')}</h2>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {message && (
          <Alert className="bg-emerald-50 border-emerald-200 text-emerald-800">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" />
              {t('update_profile')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('first_name')}</Label>
                  <Input value={form.first_name} onChange={(e) => update('first_name', e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>{t('last_name')}</Label>
                  <Input value={form.last_name} onChange={(e) => update('last_name', e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t('email')}</Label>
                <Input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>{t('change_password')}</Label>
                <Input
                  type="password"
                  placeholder="Leave blank to keep current"
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                />
              </div>

              {user?.role === 'customer' ? (
                <>
                  <div className="space-y-2">
                    <Label>{t('vat_number')}</Label>
                    <Input value={form.vat_number} onChange={(e) => update('vat_number', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('address')}</Label>
                    <Input value={form.address} onChange={(e) => update('address', e.target.value)} required />
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <Label>{t('employee_code')}</Label>
                  <Input value={form.employee_code} onChange={(e) => update('employee_code', e.target.value)} required />
                </div>
              )}

              <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
                <Save className="h-4 w-4 mr-1" /> {t('save')}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-slate-400">{t('username')}:</span> <span className="font-medium">{user?.username}</span></div>
              <div><span className="text-slate-400">{t('role')}:</span> <span className="font-medium">{t(user?.role || '')}</span></div>
              <div><span className="text-slate-400">{t('id_number')}:</span> <span className="font-medium">{user?.id}</span></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
