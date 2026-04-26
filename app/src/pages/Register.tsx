import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Plane, Globe } from 'lucide-react';

export default function Register() {
  const { t, lang, setLang } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    first_name: '',
    last_name: '',
    id_number: '',
    role: 'customer',
    vat_number: '',
    address: '',
    employee_code: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const update = (field: string, val: string) => setForm((f) => ({ ...f, [field]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setIsLoading(true);
    try {
      await api.post('/auth/register', form);
      navigate('/login');
    } catch (err: any) {
      setError(err.message || t('error'));
    } finally {
      setIsLoading(false);
    }
  };

  const isAdmin = user?.role === 'system_admin';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex flex-col">
      <nav className="w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center gap-2">
              <Plane className="h-7 w-7 text-blue-600" />
              <span className="text-xl font-bold text-slate-900">{t('app_name')}</span>
            </Link>
            <button
              onClick={() => setLang(lang === 'en' ? 'el' : 'en')}
              className="px-3 py-1.5 text-sm font-medium rounded-md border border-slate-300 hover:bg-slate-100 transition-colors"
            >
              <Globe className="h-4 w-4 inline mr-1" />
              {lang === 'en' ? 'EN' : 'EL'}
            </button>
          </div>
        </div>
      </nav>

      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg shadow-xl">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold text-center">{t('register')}</CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="first_name">{t('first_name')}</Label>
                  <Input id="first_name" value={form.first_name} onChange={(e) => update('first_name', e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last_name">{t('last_name')}</Label>
                  <Input id="last_name" value={form.last_name} onChange={(e) => update('last_name', e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">{t('username')}</Label>
                <Input id="username" value={form.username} onChange={(e) => update('username', e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('email')}</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="password">{t('password')}</Label>
                  <Input id="password" type="password" value={form.password} onChange={(e) => update('password', e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm">{t('change_password')}</Label>
                  <Input id="confirm" type="password" value={form.confirmPassword} onChange={(e) => update('confirmPassword', e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="id_number">{t('id_number')}</Label>
                <Input id="id_number" value={form.id_number} onChange={(e) => update('id_number', e.target.value)} required />
              </div>

              {isAdmin && (
                <div className="space-y-2">
                  <Label htmlFor="role">{t('role')}</Label>
                  <select
                    id="role"
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.role}
                    onChange={(e) => update('role', e.target.value)}
                  >
                    <option value="customer">{t('customer')}</option>
                    <option value="flight_manager">{t('flight_manager')}</option>
                    <option value="system_admin">{t('system_admin')}</option>
                  </select>
                </div>
              )}

              {form.role === 'customer' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="vat">{t('vat_number')}</Label>
                    <Input id="vat" value={form.vat_number} onChange={(e) => update('vat_number', e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">{t('address')}</Label>
                    <Input id="address" value={form.address} onChange={(e) => update('address', e.target.value)} required />
                  </div>
                </>
              )}

              {form.role !== 'customer' && (
                <div className="space-y-2">
                  <Label htmlFor="emp_code">{t('employee_code')}</Label>
                  <Input id="emp_code" value={form.employee_code} onChange={(e) => update('employee_code', e.target.value)} required />
                </div>
              )}

              <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
                {isLoading ? t('loading') : t('register')}
              </Button>
            </form>
            <div className="mt-4 text-center text-sm text-slate-600">
              {t('already_have_account')}{' '}
              <Link to="/login" className="text-blue-600 hover:underline font-medium">
                {t('login')}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
