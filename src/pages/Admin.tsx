import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, BarChart3, BookOpen, Users, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';

const Admin = () => {
  const [books, setBooks] = useState<any[]>([]);
  const [stats, setStats] = useState({ 
    totalBooks: 0, 
    totalBorrowed: 0, 
    totalUsers: 0, 
    revenue: 0,
    totalFines: 0 
  });
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newBook, setNewBook] = useState<{
    title: string;
    author: string;
    description: string;
    type: 'physical' | 'ebook' | 'both';
    total_copies: number;
    ebook_price: number;
    ebook_link: string;
  }>({
    title: '',
    author: '',
    description: '',
    type: 'physical',
    total_copies: 1,
    ebook_price: 0,
    ebook_link: '',
  });

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    try {
      const [booksRes, borrowRecordsRes, usersRes, paymentsRes, finesRes] = await Promise.all([
        supabase.from('books').select('*').order('created_at', { ascending: false }),
        supabase.from('borrow_records').select('id').is('return_date', null),
        supabase.from('profiles').select('id'),
        supabase.from('payments').select('amount').eq('status', 'completed'),
        supabase.from('borrow_records').select('fine').not('return_date', 'is', null).gt('fine', 0),
      ]);

      if (booksRes.data) setBooks(booksRes.data);

      setStats({
        totalBooks: booksRes.data?.length || 0,
        totalBorrowed: borrowRecordsRes.data?.length || 0,
        totalUsers: usersRes.data?.length || 0,
        revenue: paymentsRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0,
        totalFines: finesRes.data?.reduce((sum, r) => sum + Number(r.fine), 0) || 0,
      });
    } catch (error: any) {
      toast.error('Failed to fetch admin data');
    }
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('books').insert([newBook]);
      if (error) throw error;

      toast.success('Book added successfully!');
      setIsAddDialogOpen(false);
      setNewBook({
        title: '',
        author: '',
        description: '',
        type: 'physical',
        total_copies: 1,
        ebook_price: 0,
        ebook_link: '',
      });
      fetchAdminData();
    } catch (error: any) {
      toast.error('Failed to add book');
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!confirm('Are you sure you want to delete this book?')) return;

    try {
      const { error } = await supabase.from('books').delete().eq('id', id);
      if (error) throw error;

      toast.success('Book deleted successfully');
      fetchAdminData();
    } catch (error: any) {
      toast.error('Failed to delete book');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold">Admin Dashboard</h1>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Add Book
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add New Book</DialogTitle>
                <DialogDescription>Fill in the details to add a new book to the library</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddBook} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={newBook.title}
                      onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="author">Author *</Label>
                    <Input
                      id="author"
                      value={newBook.author}
                      onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={newBook.description}
                    onChange={(e) => setNewBook({ ...newBook, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">Type *</Label>
                    <Select value={newBook.type} onValueChange={(value: 'physical' | 'ebook' | 'both') => setNewBook({ ...newBook, type: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="physical">Physical</SelectItem>
                        <SelectItem value="ebook">E-book</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="copies">Total Copies *</Label>
                    <Input
                      id="copies"
                      type="number"
                      min="1"
                      value={newBook.total_copies}
                      onChange={(e) => setNewBook({ ...newBook, total_copies: parseInt(e.target.value) })}
                      required
                    />
                  </div>
                </div>
                {(newBook.type === 'ebook' || newBook.type === 'both') && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="price">E-book Price ($)</Label>
                      <Input
                        id="price"
                        type="number"
                        step="0.01"
                        min="0"
                        value={newBook.ebook_price}
                        onChange={(e) => setNewBook({ ...newBook, ebook_price: parseFloat(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="link">E-book Download Link</Label>
                      <Input
                        id="link"
                        type="url"
                        value={newBook.ebook_link}
                        onChange={(e) => setNewBook({ ...newBook, ebook_link: e.target.value })}
                      />
                    </div>
                  </>
                )}
                <Button type="submit" className="w-full">Add Book</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Books</CardTitle>
              <BookOpen className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalBooks}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Currently Borrowed</CardTitle>
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalBorrowed}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">E-book Revenue</CardTitle>
              <BarChart3 className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats.revenue.toFixed(2)}</div>
            </CardContent>
          </Card>
          <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Late Fines</CardTitle>
              <BarChart3 className="w-4 h-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">${stats.totalFines.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground mt-1">Auto-calculated</p>
            </CardContent>
          </Card>
        </div>

        {/* Books Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Books</CardTitle>
            <CardDescription>Manage your library inventory</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Copies</TableHead>
                  <TableHead>Borrowed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {books.map((book) => (
                  <TableRow key={book.id}>
                    <TableCell className="font-medium">{book.title}</TableCell>
                    <TableCell>{book.author}</TableCell>
                    <TableCell className="capitalize">{book.type}</TableCell>
                    <TableCell>{book.total_copies}</TableCell>
                    <TableCell>{book.borrowed_count}</TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          book.status === 'available' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {book.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Button variant="destructive" size="sm" onClick={() => handleDeleteBook(book.id)}>
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Admin;