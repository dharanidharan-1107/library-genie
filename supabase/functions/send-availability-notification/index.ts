import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { Resend } from 'https://esm.sh/resend@4.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotificationRequest {
  bookId: string;
}

const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { bookId }: NotificationRequest = await req.json();

    console.log('Processing availability notification for book:', bookId);

    // Get book details
    const { data: book, error: bookError } = await supabase
      .from('books')
      .select('*')
      .eq('id', bookId)
      .single();

    if (bookError || !book) {
      console.error('Book not found:', bookError);
      return new Response(
        JSON.stringify({ error: 'Book not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get all pending reservations for this book
    const { data: reservations, error: reservationsError } = await supabase
      .from('reservations')
      .select('*, profiles!inner(email, full_name)')
      .eq('book_id', bookId)
      .eq('status', 'pending')
      .order('queue_position', { ascending: true });

    if (reservationsError) {
      console.error('Error fetching reservations:', reservationsError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch reservations' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!reservations || reservations.length === 0) {
      console.log('No pending reservations found');
      return new Response(
        JSON.stringify({ message: 'No pending reservations' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send notification to the first person in queue
    const firstReservation = reservations[0];
    const userEmail = firstReservation.profiles?.email;
    const userName = firstReservation.profiles?.full_name || 'Reader';

    if (!userEmail) {
      console.error('User email not found');
      return new Response(
        JSON.stringify({ error: 'User email not found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send email notification
    const emailResponse = await resend.emails.send({
      from: 'Library <onboarding@resend.dev>',
      to: [userEmail],
      subject: `"${book.title}" is now available!`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 30px;
                border-radius: 10px 10px 0 0;
                text-align: center;
              }
              .content {
                background: #f9fafb;
                padding: 30px;
                border-radius: 0 0 10px 10px;
              }
              .book-info {
                background: white;
                padding: 20px;
                border-radius: 8px;
                margin: 20px 0;
                border-left: 4px solid #667eea;
              }
              .cta-button {
                display: inline-block;
                background: #667eea;
                color: white;
                padding: 12px 30px;
                text-decoration: none;
                border-radius: 6px;
                margin: 20px 0;
                font-weight: bold;
              }
              .footer {
                text-align: center;
                color: #6b7280;
                font-size: 12px;
                margin-top: 20px;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1 style="margin: 0;">📚 Book Available!</h1>
            </div>
            <div class="content">
              <p>Hi ${userName},</p>
              <p>Great news! The book you reserved is now available for borrowing.</p>
              
              <div class="book-info">
                <h2 style="margin-top: 0; color: #667eea;">${book.title}</h2>
                <p style="color: #6b7280; margin: 5px 0;"><strong>Author:</strong> ${book.author}</p>
                <p style="color: #6b7280; margin: 5px 0;"><strong>Your Queue Position:</strong> #${firstReservation.queue_position}</p>
              </div>

              <p>You're next in line! Visit the library catalog to borrow this book before it's taken by someone else.</p>

              <div style="text-align: center;">
                <a href="${Deno.env.get('SUPABASE_URL')}/catalog" class="cta-button">View Book in Catalog</a>
              </div>

              <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                <strong>Note:</strong> Please borrow this book soon as other users may be waiting. Your reservation will remain active until you borrow it.
              </p>
            </div>
            <div class="footer">
              <p>This is an automated message from your Digital Library Management System.</p>
            </div>
          </body>
        </html>
      `,
    });

    console.log('Availability email sent successfully:', emailResponse);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Notification sent',
        emailId: emailResponse.data?.id 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-availability-notification function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});