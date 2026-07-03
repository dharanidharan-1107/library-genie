import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';
import BookCard from '@/components/BookCard';
import PaymentDialog from '@/components/PaymentDialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Search, BookOpen, Download, Clock, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';

const Catalog = () => {
  const { user } = useAuth();
  const [books, setBooks] = useState<any[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedBook, setSelectedBook] = useState<any | null>(null);
  const [paymentBook, setPaymentBook] = useState<any | null>(null);
  const [reserveDialog, setReserveDialog] = useState<{ open: boolean; book: any | null; queuePosition: number }>({
    open: false,
    book: null,
    queuePosition: 0,
  });
  const [unavailableDialog, setUnavailableDialog] = useState<{ open: boolean; book: any | null }>({
    open: false,
    book: null,
  });

  useEffect(() => {
    fetchBooks();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredBooks(books);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = books.filter(
        (book) =>
          book.title.toLowerCase().includes(query) ||
          book.author.toLowerCase().includes(query)
      );
      setFilteredBooks(filtered);
    }
  }, [searchQuery, books]);

  const fetchBooks = async () => {
    try {
      const { data, error } = await supabase
        .from('books')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBooks(data || []);
      setFilteredBooks(data || []);
    } catch (error: any) {
      toast.error('Failed to fetch books');
    } finally {
      setLoading(false);
    }
  };

  const handleBorrow = async (bookId: string) => {
    if (!user) return;

    try {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 14); // 14 days borrowing period

      const { error: borrowError } = await supabase.from('borrow_records').insert({
        user_id: user.id,
        book_id: bookId,
        due_date: dueDate.toISOString(),
      });

      if (borrowError) throw borrowError;

      const book = books.find((b) => b.id === bookId);
      const { error: updateError } = await supabase
        .from('books')
        .update({ borrowed_count: (book?.borrowed_count || 0) + 1 })
        .eq('id', bookId);

      if (updateError) throw updateError;

      toast.success('Book borrowed successfully!');
      fetchBooks();
    } catch (error: any) {
      toast.error('Failed to borrow book');
    }
  };

  const handleReserveClick = (book: any) => {
    if (!user) {
      toast.error('Please login to reserve books');
      return;
    }
    setUnavailableDialog({ open: true, book });
  };

  const handleReserve = async (bookId: string) => {
    if (!user) return;

    try {
      const { data: existingReservations } = await supabase
        .from('reservations')
        .select('queue_position')
        .eq('book_id', bookId)
        .order('queue_position', { ascending: false })
        .limit(1);

      const queuePosition = (existingReservations?.[0]?.queue_position || 0) + 1;

      const { error } = await supabase.from('reservations').insert({
        user_id: user.id,
        book_id: bookId,
        queue_position: queuePosition,
      });

      if (error) throw error;

      const book = books.find((b) => b.id === bookId);
      setReserveDialog({ open: true, book, queuePosition });
      setUnavailableDialog({ open: false, book: null });
    } catch (error: any) {
      toast.error('Failed to reserve book');
    }
  };

  const handleDownload = async (bookId: string) => {
    if (!user) return;

    const book = books.find((b) => b.id === bookId);
    if (!book) return;

    setPaymentBook(book);
  };

  const handlePaymentSuccess = async () => {
    if (!user || !paymentBook) return;

    try {
      const { error } = await supabase.from('payments').insert({
        user_id: user.id,
        book_id: paymentBook.id,
        amount: paymentBook.ebook_price || 0,
        status: 'completed',
      });

      if (error) throw error;

      toast.success('E-book purchased! Downloading...');
      if (paymentBook.ebook_link) {
        window.open(paymentBook.ebook_link, '_blank');
      }
      setPaymentBook(null);
    } catch (error: any) {
      toast.error('Failed to process purchase');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4">Book Catalog</h1>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by title or author..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading books...</p>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">No books found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {filteredBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onBorrow={() => handleBorrow(book.id)}
                onReserve={() => handleReserveClick(book)}
                onDownload={() => handleDownload(book.id)}
                onViewDetails={() => setSelectedBook(book)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Book Details Dialog */}
      <Dialog open={!!selectedBook} onOpenChange={() => setSelectedBook(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedBook && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl">{selectedBook.title}</DialogTitle>
                <DialogDescription>by {selectedBook.author}</DialogDescription>
              </DialogHeader>
              <div className="grid md:grid-cols-2 gap-6 mt-4">
                <div className="aspect-[3/4] bg-gradient-to-br from-primary/10 to-accent/10 rounded-lg overflow-hidden">
                  {selectedBook.cover_image_url ? (
                    <img
                      src={selectedBook.cover_image_url}
                      alt={selectedBook.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <BookOpen className="w-24 h-24 text-muted-foreground/40" />
                    </div>
                  )}
                </div>
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold mb-2">Status</h3>
                    <Badge variant={selectedBook.status === 'available' ? 'default' : 'secondary'}>
                      {selectedBook.status}
                    </Badge>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Type</h3>
                    <p className="text-muted-foreground capitalize">{selectedBook.type}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Availability</h3>
                    <p className="text-muted-foreground">
                      {selectedBook.total_copies - selectedBook.borrowed_count} of {selectedBook.total_copies} copies available
                    </p>
                  </div>
                  {(selectedBook.type === 'ebook' || selectedBook.type === 'both') && (
                    <div>
                      <h3 className="font-semibold mb-2">E-book Price</h3>
                      <p className="text-muted-foreground">${selectedBook.ebook_price?.toFixed(2) || '0.00'}</p>
                    </div>
                  )}
                  {selectedBook.description && (
                    <div>
                      <h3 className="font-semibold mb-2">Description</h3>
                      <p className="text-muted-foreground">{selectedBook.description}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-4">
                    {selectedBook.status === 'available' && (
                      <Button onClick={() => { handleBorrow(selectedBook.id); setSelectedBook(null); }} className="flex-1">
                        Borrow
                      </Button>
                    )}
                    {selectedBook.status === 'unavailable' && (
                      <Button onClick={() => { handleReserveClick(selectedBook); setSelectedBook(null); }} variant="secondary" className="flex-1">
                        Reserve
                      </Button>
                    )}
                    {(selectedBook.type === 'ebook' || selectedBook.type === 'both') && (
                      <Button onClick={() => { handleDownload(selectedBook.id); setSelectedBook(null); }} variant="outline" className="flex-1">
                        <Download className="w-4 h-4 mr-2" />
                        Download ${selectedBook.ebook_price?.toFixed(2) || '0.00'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Unavailable Book Options Dialog */}
      <Dialog open={unavailableDialog.open} onOpenChange={(open) => setUnavailableDialog({ open, book: null })}>
        <DialogContent className="max-w-2xl">
          {unavailableDialog.book && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl text-center">Book Currently Unavailable</DialogTitle>
                <DialogDescription className="text-center text-base">
                  "{unavailableDialog.book.title}" is currently borrowed. Choose an option:
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid md:grid-cols-2 gap-6 mt-6">
                {/* Wait in Queue Option */}
                <Card className="border-2 hover:border-primary transition-colors cursor-pointer" onClick={() => handleReserve(unavailableDialog.book.id)}>
                  <CardContent className="p-6 text-center space-y-4">
                    <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                      <Clock className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold">Wait in Queue</h3>
                    <p className="text-muted-foreground">
                      Reserve this book and get notified when it becomes available for borrowing.
                    </p>
                    <div className="pt-2">
                      <Badge variant="secondary" className="text-sm">FREE</Badge>
                    </div>
                    <Button className="w-full" variant="secondary">
                      Join Queue
                    </Button>
                  </CardContent>
                </Card>

                {/* Purchase E-book Option */}
                {(unavailableDialog.book.type === 'ebook' || unavailableDialog.book.type === 'both') && (
                  <Card className="border-2 hover:border-primary transition-colors cursor-pointer" onClick={() => {
                    handleDownload(unavailableDialog.book.id);
                    setUnavailableDialog({ open: false, book: null });
                  }}>
                    <CardContent className="p-6 text-center space-y-4">
                      <div className="w-16 h-16 mx-auto bg-accent/10 rounded-full flex items-center justify-center">
                        <ShoppingCart className="w-8 h-8 text-accent" />
                      </div>
                      <h3 className="text-xl font-semibold">Purchase E-book</h3>
                      <p className="text-muted-foreground">
                        Get instant access by purchasing the digital version. Download anytime!
                      </p>
                      <div className="pt-2">
                        <Badge variant="default" className="text-sm">
                          ${unavailableDialog.book.ebook_price?.toFixed(2) || '0.00'}
                        </Badge>
                      </div>
                      <Button className="w-full">
                        <Download className="w-4 h-4 mr-2" />
                        Buy Now
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reservation Success Dialog */}
      <Dialog open={reserveDialog.open} onOpenChange={(open) => setReserveDialog({ open, book: null, queuePosition: 0 })}>
        <DialogContent className="max-w-md">
          {reserveDialog.book && (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                <Clock className="w-10 h-10 text-primary" />
              </div>
              
              <div className="space-y-2">
                <DialogTitle className="text-2xl">Reservation Confirmed!</DialogTitle>
                <DialogDescription className="text-base">
                  You've been added to the queue for
                </DialogDescription>
              </div>

              <Card className="border-2 border-primary/20">
                <CardContent className="p-6">
                  <h3 className="font-semibold text-lg mb-2">{reserveDialog.book.title}</h3>
                  <p className="text-sm text-muted-foreground mb-4">by {reserveDialog.book.author}</p>
                  
                  <div className="bg-primary/5 rounded-lg p-4 space-y-2">
                    <p className="text-sm text-muted-foreground">Your Queue Position</p>
                    <p className="text-4xl font-bold text-primary">#{reserveDialog.queuePosition}</p>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-2 text-sm text-muted-foreground">
                <p>📧 You'll receive an email notification when this book becomes available.</p>
                <p>⏱️ Estimated wait time depends on current borrowers returning the book.</p>
              </div>

              <Button onClick={() => setReserveDialog({ open: false, book: null, queuePosition: 0 })} className="w-full">
                Got it!
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      {paymentBook && (
        <PaymentDialog
          open={!!paymentBook}
          onOpenChange={(open) => !open && setPaymentBook(null)}
          amount={paymentBook.ebook_price || 0}
          bookTitle={paymentBook.title}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};

export default Catalog;