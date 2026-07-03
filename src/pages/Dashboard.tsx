import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PaymentDialog from '@/components/PaymentDialog';
import { Calendar, Clock, BookOpen, AlertCircle, DollarSign, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const Dashboard = () => {
  const { user } = useAuth();
  const [borrowedBooks, setBorrowedBooks] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [returnedBooks, setReturnedBooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fineDialog, setFineDialog] = useState<{ open: boolean; record: any | null; fine: number }>({
    open: false,
    record: null,
    fine: 0,
  });
  const [paymentDialog, setPaymentDialog] = useState<{ open: boolean; fine: number; recordId: string | null }>({
    open: false,
    fine: 0,
    recordId: null,
  });

  useEffect(() => {
    if (user) {
      fetchUserData();
    }
  }, [user]);

  const fetchUserData = async () => {
    try {
      const [borrowedRes, reservationsRes, returnedRes] = await Promise.all([
        supabase
          .from('borrow_records')
          .select('*, books(*)')
          .eq('user_id', user!.id)
          .is('return_date', null)
          .order('issue_date', { ascending: false }),
        supabase
          .from('reservations')
          .select('*, books(*)')
          .eq('user_id', user!.id)
          .eq('status', 'pending')
          .order('created_at', { ascending: false }),
        supabase
          .from('borrow_records')
          .select('*, books(*)')
          .eq('user_id', user!.id)
          .not('return_date', 'is', null)
          .gt('fine', 0)
          .order('return_date', { ascending: false })
          .limit(10),
      ]);

      if (borrowedRes.error) throw borrowedRes.error;
      if (reservationsRes.error) throw reservationsRes.error;
      if (returnedRes.error) throw returnedRes.error;

      setBorrowedBooks(borrowedRes.data || []);
      setReservations(reservationsRes.data || []);
      setReturnedBooks(returnedRes.data || []);
    } catch (error: any) {
      toast.error('Failed to fetch your data');
    } finally {
      setLoading(false);
    }
  };

  const handleReturn = async (recordId: string, bookId: string, borrowedCount: number, dueDate: string) => {
    try {
      // Update return date - this will trigger the fine calculation via database trigger
      const { data: updatedRecord, error: returnError } = await supabase
        .from('borrow_records')
        .update({ return_date: new Date().toISOString() })
        .eq('id', recordId)
        .select()
        .single();

      if (returnError) throw returnError;

      const { error: updateError } = await supabase
        .from('books')
        .update({ borrowed_count: Math.max(0, borrowedCount - 1) })
        .eq('id', bookId);

      if (updateError) throw updateError;

      // Check if there's a fine
      const calculatedFine = updatedRecord?.fine || 0;
      
      if (calculatedFine > 0) {
        // Show fine dialog
        setFineDialog({ 
          open: true, 
          record: updatedRecord,
          fine: calculatedFine 
        });
      } else {
        toast.success('Book returned successfully!');
      }
      
      fetchUserData();
    } catch (error: any) {
      toast.error('Failed to return book');
      console.error('Return error:', error);
    }
  };

  const handlePayFine = () => {
    if (fineDialog.record) {
      setPaymentDialog({
        open: true,
        fine: fineDialog.fine,
        recordId: fineDialog.record.id,
      });
      setFineDialog({ open: false, record: null, fine: 0 });
    }
  };

  const handleFinePaymentSuccess = async () => {
    toast.success('Fine paid successfully!');
    setPaymentDialog({ open: false, fine: 0, recordId: null });
    fetchUserData();
  };

  const handleCancelReservation = async (reservationId: string) => {
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: 'cancelled' })
        .eq('id', reservationId);

      if (error) throw error;

      toast.success('Reservation cancelled');
      fetchUserData();
    } catch (error: any) {
      toast.error('Failed to cancel reservation');
    }
  };

  const isOverdue = (dueDate: string) => {
    return new Date(dueDate) < new Date();
  };

  const calculateDaysOverdue = (dueDate: string) => {
    const due = new Date(dueDate);
    const now = new Date();
    const diffTime = now.getTime() - due.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container py-12 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-8">
        <h1 className="text-4xl font-bold mb-8">My Dashboard</h1>

        <div className="grid gap-8">
          {/* Borrowed Books Section */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
              <BookOpen className="w-6 h-6" />
              Currently Borrowed ({borrowedBooks.length})
            </h2>
            {borrowedBooks.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">You haven't borrowed any books yet</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {borrowedBooks.map((record) => (
                  <Card key={record.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>{record.books?.title}</CardTitle>
                          <CardDescription>{record.books?.author}</CardDescription>
                        </div>
                        {isOverdue(record.due_date) && (
                          <Badge variant="destructive" className="flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            Overdue
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            Issued: {new Date(record.issue_date).toLocaleDateString()}
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            Due: {new Date(record.due_date).toLocaleDateString()}
                          </div>
                        </div>
                        {isOverdue(record.due_date) && (
                          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                            <p className="text-sm font-medium text-destructive">
                              ⚠️ {calculateDaysOverdue(record.due_date)} days overdue - Fine: ${calculateDaysOverdue(record.due_date).toFixed(2)}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              $1.00 per day late fee will be charged upon return
                            </p>
                          </div>
                        )}
                        <Button
                          onClick={() => handleReturn(record.id, record.books.id, record.books.borrowed_count, record.due_date)}
                          variant="outline"
                          className="w-full"
                        >
                          Return Book
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Reservations Section */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
              <Clock className="w-6 h-6" />
              Active Reservations ({reservations.length})
            </h2>
            {reservations.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">No active reservations</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {reservations.map((reservation) => (
                  <Card key={reservation.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>{reservation.books?.title}</CardTitle>
                          <CardDescription>{reservation.books?.author}</CardDescription>
                        </div>
                        <Badge>Queue #{reservation.queue_position}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">
                          Reserved on {new Date(reservation.created_at).toLocaleDateString()}
                        </p>
                        <Button
                          onClick={() => handleCancelReservation(reservation.id)}
                          variant="outline"
                          size="sm"
                        >
                          Cancel
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Fines Section */}
          {returnedBooks.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                <DollarSign className="w-6 h-6" />
                Recent Fines ({returnedBooks.length})
              </h2>
              <div className="grid gap-4">
                {returnedBooks.map((record) => (
                  <Card key={record.id} className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/20">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>{record.books?.title}</CardTitle>
                          <CardDescription>{record.books?.author}</CardDescription>
                        </div>
                        <Badge variant="destructive" className="flex items-center gap-1">
                          <DollarSign className="w-3 h-3" />
                          ${record.fine?.toFixed(2)}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-4">
                          <span>Due: {new Date(record.due_date).toLocaleDateString()}</span>
                          <span>Returned: {new Date(record.return_date).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs bg-amber-100 dark:bg-amber-950/40 p-2 rounded">
                          ⚠️ This book was returned {calculateDaysOverdue(record.due_date)} days late. Fine was automatically calculated.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Fine Alert Dialog */}
      <Dialog open={fineDialog.open} onOpenChange={(open) => !open && setFineDialog({ open: false, record: null, fine: 0 })}>
        <DialogContent className="max-w-md">
          {fineDialog.record && (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 mx-auto bg-amber-100 dark:bg-amber-950/40 rounded-full flex items-center justify-center">
                <AlertCircle className="w-10 h-10 text-amber-600" />
              </div>
              
              <div className="space-y-2">
                <DialogTitle className="text-2xl">Late Return Fine</DialogTitle>
                <DialogDescription className="text-base">
                  This book was returned after the due date
                </DialogDescription>
              </div>

              <Card className="border-2 border-amber-200">
                <CardContent className="p-6">
                  <h3 className="font-semibold text-lg mb-2">{fineDialog.record.books?.title}</h3>
                  <p className="text-sm text-muted-foreground mb-4">by {fineDialog.record.books?.author}</p>
                  
                  <div className="bg-amber-50 dark:bg-amber-950/40 rounded-lg p-4 space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Due Date:</span>
                      <span className="font-medium">{new Date(fineDialog.record.due_date).toLocaleDateString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Return Date:</span>
                      <span className="font-medium">{new Date(fineDialog.record.return_date).toLocaleDateString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Days Late:</span>
                      <span className="font-medium">{calculateDaysOverdue(fineDialog.record.due_date)} days</span>
                    </div>
                    <div className="border-t border-amber-200 pt-2 mt-2">
                      <div className="flex justify-between">
                        <span className="font-semibold">Fine Amount:</span>
                        <span className="text-2xl font-bold text-amber-600">${fineDialog.fine.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Fine calculated at $1.00 per day overdue
                  </p>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button onClick={() => setFineDialog({ open: false, record: null, fine: 0 })} variant="outline" className="flex-1">
                  Pay Later
                </Button>
                <Button onClick={handlePayFine} className="flex-1">
                  <DollarSign className="w-4 h-4 mr-2" />
                  Pay Now
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Fine Payment Dialog */}
      {paymentDialog.recordId && (
        <PaymentDialog
          open={paymentDialog.open}
          onOpenChange={(open) => !open && setPaymentDialog({ open: false, fine: 0, recordId: null })}
          amount={paymentDialog.fine}
          bookTitle="Late Return Fine"
          onPaymentSuccess={handleFinePaymentSuccess}
        />
      )}
    </div>
  );
};

export default Dashboard;