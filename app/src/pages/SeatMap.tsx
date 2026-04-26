import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Armchair, ArrowLeft, Check, X, Plane } from 'lucide-react';

export default function SeatMap() {
  const { flightId } = useParams<{ flightId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [flight, setFlight] = useState<any>(null);
  const [seatMap, setSeatMap] = useState<any[]>([]);
  const [myReservation, setMyReservation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [selectedSeat, setSelectedSeat] = useState<{ row: number; column: number } | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await api.get(`/flights/${flightId}/seats`);
      setFlight(data.flight);
      setSeatMap(data.seat_map || []);

      // Find my reservation on this flight
      const resData = await api.get('/reservations');
      const myRes = resData.reservations?.find(
        (r: any) => r.flight_id === Number(flightId) && r.customer_id === user?.id && r.status !== 'CANCELLED'
      );
      setMyReservation(myRes || null);
      if (myRes?.seat_row && myRes?.seat_column) {
        setSelectedSeat({ row: myRes.seat_row, column: myRes.seat_column });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [flightId, user]);

  const handleSelectSeat = (row: number, col: number) => {
    if (!myReservation) return;
    if (myReservation.type === 'ECONOMY') {
      setError('Economy reservations do not include seat selection');
      return;
    }
    const seatRow = seatMap.find((r) => r.row === row);
    const seat = seatRow?.seats?.find((s: any) => s.column === col);
    if (!seat || seat.occupied) return;
    if (myReservation.type === 'NORMAL' && seat.is_business) return;
    setSelectedSeat({ row, column: col });
  };

  const handleBookSeat = async () => {
    if (!selectedSeat || !myReservation) return;
    setError('');
    setMessage('');
    try {
      await api.post(`/reservations/${myReservation.id}/seat`, {
        row: selectedSeat.row,
        column: selectedSeat.column,
      });
      setMessage('Seat booked successfully');
      fetchData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleReleaseSeat = async () => {
    if (!myReservation) return;
    setError('');
    setMessage('');
    try {
      await api.delete(`/reservations/${myReservation.id}/seat`);
      setMessage('Seat released successfully');
      setSelectedSeat(null);
      fetchData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-500">{t('loading')}</div>
        </div>
      </Layout>
    );
  }

  if (!flight) {
    return (
      <Layout>
        <div className="text-slate-500">{t('not_found')}</div>
      </Layout>
    );
  }

  const canSelectSeat = myReservation && myReservation.type !== 'ECONOMY' && flight.status === 'STAFFED' && myReservation.status !== 'CANCELLED' && myReservation.status !== 'COMPLETED';

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4 mr-1" /> {t('back')}
          </Button>
          <h2 className="text-2xl font-bold text-slate-900">{t('seat_selection')}</h2>
        </div>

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
            <div className="flex items-center gap-3">
              <Plane className="h-6 w-6 text-blue-600" />
              <CardTitle>{flight.flight_number} — {flight.aircraft}</CardTitle>
              <Badge className={
                flight.status === 'CREATED' ? 'bg-blue-100 text-blue-700' :
                flight.status === 'STAFFED' ? 'bg-emerald-100 text-emerald-700' :
                flight.status === 'COMPLETED' ? 'bg-slate-100 text-slate-700' : 'bg-red-100 text-red-700'
              }>{t(flight.status.toLowerCase())}</Badge>
            </div>
            <p className="text-sm text-slate-500">{flight.flight_date} {flight.flight_time}</p>
          </CardHeader>
          <CardContent>
            {myReservation && (
              <div className="mb-6 p-4 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <span className="text-sm text-slate-500">{t('reservation')}:</span>{' '}
                    <Badge className={
                      myReservation.type === 'BUSINESS' ? 'bg-purple-100 text-purple-700' :
                      myReservation.type === 'NORMAL' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                    }>{t(myReservation.type.toLowerCase())}</Badge>
                  </div>
                  <div>
                    <span className="text-sm text-slate-500">{t('status')}:</span>{' '}
                    <Badge className={
                      myReservation.status === 'CREATED' ? 'bg-blue-100 text-blue-700' :
                      myReservation.status === 'COMPLETED' ? 'bg-slate-100 text-slate-700' : 'bg-red-100 text-red-700'
                    }>{t(myReservation.status.toLowerCase())}</Badge>
                  </div>
                  <div>
                    <span className="text-sm text-slate-500">{t('seat_row')}:</span>{' '}
                    <span className="font-medium">{myReservation.seat_row ?? t('no_seat')}</span>
                  </div>
                  <div>
                    <span className="text-sm text-slate-500">{t('seat_column')}:</span>{' '}
                    <span className="font-medium">{myReservation.seat_column ?? '-'}</span>
                  </div>
                </div>
                {canSelectSeat && (
                  <div className="flex gap-2 mt-4">
                    {selectedSeat && (selectedSeat.row !== myReservation.seat_row || selectedSeat.column !== myReservation.seat_column) && (
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={handleBookSeat}>
                        <Check className="h-4 w-4 mr-1" /> {myReservation.seat_row ? t('change_seat') : t('select_seat')}
                      </Button>
                    )}
                    {myReservation.seat_row && (
                      <Button size="sm" variant="outline" onClick={handleReleaseSeat}>
                        <X className="h-4 w-4 mr-1" /> {t('release_seat')}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {!myReservation && (
              <Alert className="mb-6">
                <AlertDescription>You do not have a reservation on this flight.</AlertDescription>
              </Alert>
            )}

            {myReservation?.type === 'ECONOMY' && (
              <Alert className="mb-6 bg-amber-50 border-amber-200 text-amber-800">
                <AlertDescription>Economy reservations do not include seat selection.</AlertDescription>
              </Alert>
            )}

            {/* Seat Map Grid */}
            <div className="space-y-4">
              {seatMap.map((row) => (
                <div key={row.row} className="flex items-center gap-2">
                  <span className="w-8 text-sm font-medium text-slate-500 text-right">{row.row}</span>
                  <div className="flex gap-2">
                    {row.seats.map((seat: any) => {
                      const isMySeat = myReservation?.seat_row === seat.row && myReservation?.seat_column === seat.column;
                      const isSelected = selectedSeat?.row === seat.row && selectedSeat?.column === seat.column;
                      const canSelect = canSelectSeat && !seat.occupied && (myReservation?.type === 'BUSINESS' || !seat.is_business);

                      let seatClass = 'w-10 h-10 rounded-lg flex items-center justify-center text-sm font-medium transition-all ';
                      if (isMySeat) {
                        seatClass += 'bg-blue-600 text-white shadow-lg ring-2 ring-blue-300 ';
                      } else if (isSelected) {
                        seatClass += 'bg-emerald-500 text-white shadow-lg ring-2 ring-emerald-300 ';
                      } else if (seat.occupied) {
                        seatClass += 'bg-slate-300 text-slate-500 cursor-not-allowed ';
                      } else if (seat.is_business) {
                        seatClass += canSelect ? 'bg-purple-100 text-purple-700 hover:bg-purple-200 cursor-pointer border border-purple-300 ' : 'bg-purple-50 text-purple-300 cursor-not-allowed border border-purple-200 ';
                      } else {
                        seatClass += canSelect ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer border border-slate-300 ' : 'bg-slate-50 text-slate-300 cursor-not-allowed border border-slate-200 ';
                      }

                      return (
                        <button
                          key={seat.column}
                          className={seatClass}
                          onClick={() => canSelect && handleSelectSeat(seat.row, seat.column)}
                          disabled={!canSelect && !isMySeat}
                          title={`Row ${seat.row}, Col ${seat.column}${seat.is_business ? ' (Business)' : ''}${seat.occupied ? ' - Occupied' : ''}`}
                        >
                          <Armchair className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                  <span className="w-8 text-sm font-medium text-slate-500">{row.row}</span>
                </div>
              ))}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center"><Armchair className="h-3 w-3 text-white" /></div>
                <span className="text-sm text-slate-600">{t('your_seat')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-emerald-500 flex items-center justify-center"><Armchair className="h-3 w-3 text-white" /></div>
                <span className="text-sm text-slate-600">{t('selected')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-purple-100 border border-purple-300 flex items-center justify-center"><Armchair className="h-3 w-3 text-purple-700" /></div>
                <span className="text-sm text-slate-600">{t('business')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-slate-100 border border-slate-300 flex items-center justify-center"><Armchair className="h-3 w-3 text-slate-700" /></div>
                <span className="text-sm text-slate-600">{t('normal')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-slate-300 flex items-center justify-center"><Armchair className="h-3 w-3 text-slate-500" /></div>
                <span className="text-sm text-slate-600">{t('occupied')}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
