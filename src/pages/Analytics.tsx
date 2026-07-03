import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { BookOpen, Users, TrendingUp, DollarSign } from 'lucide-react';
import { toast } from 'sonner';

const Analytics = () => {
  const [stats, setStats] = useState({
    totalBooks: 0,
    totalBorrowed: 0,
    totalUsers: 0,
    revenue: 0,
  });
  const [mostBorrowedBooks, setMostBorrowedBooks] = useState<any[]>([]);
  const [topBorrowers, setTopBorrowers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      // Fetch overall stats
      const [booksRes, borrowRecordsRes, usersRes, paymentsRes] = await Promise.all([
        supabase.from('books').select('id'),
        supabase.from('borrow_records').select('id').is('return_date', null),
        supabase.from('profiles').select('id'),
        supabase.from('payments').select('amount').eq('status', 'completed'),
      ]);

      setStats({
        totalBooks: booksRes.data?.length || 0,
        totalBorrowed: borrowRecordsRes.data?.length || 0,
        totalUsers: usersRes.data?.length || 0,
        revenue: paymentsRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0,
      });

      // Fetch most borrowed books
      const { data: books } = await supabase
        .from('books')
        .select('title, borrowed_count')
        .order('borrowed_count', { ascending: false })
        .limit(5);

      setMostBorrowedBooks(books || []);

      // Fetch top borrowers
      const { data: borrowData } = await supabase
        .from('borrow_records')
        .select('user_id, profiles(full_name)');

      if (borrowData) {
        const borrowerCounts = borrowData.reduce((acc: any, record: any) => {
          const userId = record.user_id;
          const userName = record.profiles?.full_name || 'Unknown User';
          if (!acc[userId]) {
            acc[userId] = { name: userName, count: 0 };
          }
          acc[userId].count++;
          return acc;
        }, {});

        const topBorrowersData = Object.values(borrowerCounts)
          .sort((a: any, b: any) => b.count - a.count)
          .slice(0, 5);

        setTopBorrowers(topBorrowersData as any[]);
      }
    } catch (error: any) {
      toast.error('Failed to fetch analytics');
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--secondary))', 'hsl(var(--muted))', 'hsl(var(--destructive))'];

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="container py-8">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading analytics...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Library Analytics</h1>
          <p className="text-muted-foreground">Visual insights and statistics</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Books</CardTitle>
              <BookOpen className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">{stats.totalBooks}</div>
              <p className="text-xs text-muted-foreground mt-1">In library collection</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Currently Borrowed</CardTitle>
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-accent">{stats.totalBorrowed}</div>
              <p className="text-xs text-muted-foreground mt-1">Active borrows</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-secondary-foreground">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground mt-1">Registered members</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">E-book Revenue</CardTitle>
              <DollarSign className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-accent">₹{stats.revenue.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground mt-1">Total earnings</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          {/* Most Borrowed Books Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Most Borrowed Books</CardTitle>
              <CardDescription>Top 5 books by borrow frequency</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={mostBorrowedBooks}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="title" 
                    angle={-45}
                    textAnchor="end"
                    height={100}
                    tick={{ fill: 'hsl(var(--foreground))' }}
                  />
                  <YAxis tick={{ fill: 'hsl(var(--foreground))' }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="borrowed_count" fill="hsl(var(--primary))" name="Borrow Count" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Top Borrowers Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Top Borrowers</CardTitle>
              <CardDescription>Users with most borrowed books</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={topBorrowers}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, count }) => `${name}: ${count}`}
                    outerRadius={100}
                    fill="hsl(var(--primary))"
                    dataKey="count"
                  >
                    {topBorrowers.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Books Table */}
        <Card>
          <CardHeader>
            <CardTitle>Borrowing Summary</CardTitle>
            <CardDescription>Detailed breakdown of most borrowed books</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mostBorrowedBooks.map((book, index) => (
                <div key={index} className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/5 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary font-bold">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-semibold">{book.title}</p>
                      <p className="text-sm text-muted-foreground">{book.borrowed_count} times borrowed</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="h-2 w-32 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-accent transition-all"
                        style={{ width: `${(book.borrowed_count / (mostBorrowedBooks[0]?.borrowed_count || 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Analytics;
