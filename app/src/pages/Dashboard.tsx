import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plane, Users, Ticket, Calendar, ArrowRight } from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState({ flights: 0, users: 0, reservations: 0, myReservations: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const flightsData = await api.get('/flights');
        const flights = flightsData.flights || [];
        const resData = await api.get('/reservations');
        const reservations = resData.reservations || [];
        let users = [];
        if (user?.role === 'system_admin') {
          const usersData = await api.get('/users');
          users = usersData.users || [];
        }
        setStats({
          flights: flights.length,
          users: users.length,
          reservations: reservations.length,
          myReservations: reservations.filter((r: any) => r.customer_id === user?.id).length,
        });
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user]);

  const roleCards = () => {
    if (user?.role === 'customer') {
      return (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('my_reservations')}</CardTitle>
              <Ticket className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.myReservations}</div>
              <Link to="/reservations" className="text-sm text-blue-600 hover:underline inline-flex items-center mt-2">
                {t('view')} <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('flights')}</CardTitle>
              <Calendar className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.flights}</div>
              <Link to="/flights" className="text-sm text-blue-600 hover:underline inline-flex items-center mt-2">
                {t('view')} <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('profile')}</CardTitle>
              <Users className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-sm text-slate-600">{user?.first_name} {user?.last_name}</div>
              <Link to="/profile" className="text-sm text-blue-600 hover:underline inline-flex items-center mt-2">
                {t('edit')} <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (user?.role === 'flight_manager') {
      return (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('total_flights')}</CardTitle>
              <Plane className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.flights}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('total_reservations')}</CardTitle>
              <Ticket className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.reservations}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('my_reservations')}</CardTitle>
              <Calendar className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.myReservations}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{t('profile')}</CardTitle>
              <Users className="h-4 w-4 text-slate-600" />
            </CardHeader>
            <CardContent>
              <div className="text-sm text-slate-600">{user?.first_name} {user?.last_name}</div>
            </CardContent>
          </Card>
        </div>
      );
    }

    // system_admin
    return (
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">{t('total_flights')}</CardTitle>
            <Plane className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{stats.flights}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">{t('total_users')}</CardTitle>
            <Users className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{stats.users}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">{t('total_reservations')}</CardTitle>
            <Ticket className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{stats.reservations}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">{t('profile')}</CardTitle>
            <Calendar className="h-4 w-4 text-slate-600" />
          </CardHeader>
          <CardContent>
            <div className="text-sm text-slate-600">{user?.first_name} {user?.last_name}</div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{t('welcome')}, {user?.first_name}!</h2>
          <p className="text-slate-500 mt-1">{t('overview')}</p>
        </div>
        {loading ? (
          <div className="text-slate-500">{t('loading')}</div>
        ) : (
          <>{roleCards()}</>
        )}

        {/* Quick Actions */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {user?.role === 'system_admin' && (
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <Users className="h-8 w-8 text-blue-600 mb-4" />
                <h3 className="font-semibold text-slate-900 mb-1">{t('manage_users')}</h3>
                <p className="text-sm text-slate-500 mb-4">{t('user_management')}</p>
                <Link to="/users">
                  <Button variant="outline" size="sm">{t('view')} <ArrowRight className="ml-1 h-3 w-3" /></Button>
                </Link>
              </CardContent>
            </Card>
          )}
          {(user?.role === 'flight_manager' || user?.role === 'system_admin') && (
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <Plane className="h-8 w-8 text-emerald-600 mb-4" />
                <h3 className="font-semibold text-slate-900 mb-1">{t('manage_flights')}</h3>
                <p className="text-sm text-slate-500 mb-4">{t('flights')}</p>
                <Link to="/flights">
                  <Button variant="outline" size="sm">{t('view')} <ArrowRight className="ml-1 h-3 w-3" /></Button>
                </Link>
              </CardContent>
            </Card>
          )}
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <Ticket className="h-8 w-8 text-amber-600 mb-4" />
              <h3 className="font-semibold text-slate-900 mb-1">{t('reservations')}</h3>
              <p className="text-sm text-slate-500 mb-4">{t('my_reservations')}</p>
              <Link to="/reservations">
                <Button variant="outline" size="sm">{t('view')} <ArrowRight className="ml-1 h-3 w-3" /></Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
