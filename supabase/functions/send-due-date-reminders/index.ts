import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { Resend } from 'https://esm.sh/resend@4.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Checking for books due soon...');

    // Get current date and calculate tomorrow's date
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(23, 59, 59, 999);

    // Find all unreturned books that are due within 24 hours or overdue
    const { data: dueRecords, error: recordsError } = await supabase
      .from('borrow_records')
      .select(`
        id,
        due_date,
        issue_date,
        user_id,
        book_id,
        books (
          title,
          author,
          cover_image_url
        ),
        profiles (
          email,
          full_name
        )
      `)
      .is('return_date', null)
      .lte('due_date', tomorrow.toISOString());

    if (recordsError) {
      console.error('Error fetching due records:', recordsError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch due records' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!dueRecords || dueRecords.length === 0) {
      console.log('No books due soon');
      return new Response(
        JSON.stringify({ message: 'No reminders to send', count: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${dueRecords.length} books due soon`);

    // Send reminder email for each due book
    const emailPromises = dueRecords.map(async (record: any) => {
      const dueDate = new Date(record.due_date);
      const isOverdue = dueDate < now;
      const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      const book = record.books;
      const profile = record.profiles;

      if (!profile?.email || !book?.title) {
        console.log('Skipping record due to missing data:', record.id);
        return null;
      }

      const urgencyClass = isOverdue ? 'overdue' : (daysUntilDue === 0 ? 'today' : 'tomorrow');
      const urgencyColor = isOverdue ? '#dc2626' : (daysUntilDue === 0 ? '#ea580c' : '#f59e0b');
      const urgencyText = isOverdue ? '⚠️ OVERDUE' : (daysUntilDue === 0 ? '⏰ Due Today' : '📅 Due Tomorrow');

      try {
        const emailResponse = await resend.emails.send({
          from: 'Digital Library <onboarding@resend.dev>',
          to: [profile.email],
          subject: `${urgencyText}: Return "${book.title}"`,
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <style>
                  body {
                    font-family: Arial, sans-serif;
                    line-height: 1.6;
                    color: #333;
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                  }
                  .header {
                    background: ${urgencyColor};
                    color: white;
                    padding: 30px;
                    text-align: center;
                    border-radius: 10px 10px 0 0;
                  }
                  .content {
                    background: #f9f9f9;
                    padding: 30px;
                    border: 1px solid #ddd;
                    border-top: none;
                  }
                  .book-card {
                    background: white;
                    padding: 20px;
                    border-radius: 8px;
                    margin: 20px 0;
                    display: flex;
                    gap: 20px;
                    align-items: center;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                  }
                  .book-cover {
                    width: 100px;
                    height: 140px;
                    object-fit: cover;
                    border-radius: 4px;
                  }
                  .book-info {
                    flex: 1;
                  }
                  .due-badge {
                    display: inline-block;
                    background: ${urgencyColor};
                    color: white;
                    padding: 8px 16px;
                    border-radius: 20px;
                    font-weight: bold;
                    margin: 10px 0;
                  }
                  .warning-box {
                    background: ${isOverdue ? '#fee2e2' : '#fff7ed'};
                    border: 2px solid ${urgencyColor};
                    padding: 20px;
                    border-radius: 8px;
                    margin: 20px 0;
                  }
                  .action-button {
                    display: inline-block;
                    background: #667eea;
                    color: white;
                    padding: 12px 30px;
                    text-decoration: none;
                    border-radius: 5px;
                    margin: 20px 0;
                    font-weight: bold;
                  }
                  .footer {
                    text-align: center;
                    padding: 20px;
                    color: #888;
                    font-size: 12px;
                    border-top: 1px solid #ddd;
                  }
                </style>
              </head>
              <body>
                <div class="header">
                  <h1>${urgencyText}</h1>
                  <p>Book Return Reminder</p>
                </div>
                
                <div class="content">
                  <p>Hello ${profile.full_name},</p>
                  
                  ${isOverdue ? 
                    '<p><strong>This book is now overdue!</strong> Please return it as soon as possible to avoid additional fines.</p>' :
                    '<p>This is a friendly reminder that your borrowed book is due soon.</p>'
                  }
                  
                  <div class="book-card">
                    ${book.cover_image_url ? 
                      `<img src="${book.cover_image_url}" alt="${book.title}" class="book-cover" />` :
                      '<div style="width: 100px; height: 140px; background: #e5e7eb; border-radius: 4px; display: flex; align-items: center; justify-content: center;">📚</div>'
                    }
                    <div class="book-info">
                      <h2 style="margin: 0 0 10px 0; color: #667eea;">${book.title}</h2>
                      <p style="margin: 5px 0; color: #666;">by ${book.author}</p>
                      <div class="due-badge">${urgencyText}</div>
                      <p style="margin: 10px 0 0 0;"><strong>Due Date:</strong> ${dueDate.toLocaleDateString('en-US', { 
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}</p>
                    </div>
                  </div>
                  
                  <div class="warning-box">
                    ${isOverdue ?
                      '<p style="margin: 0;"><strong>⚠️ Overdue Fine:</strong> Late returns may incur fines. Please return the book to the library as soon as possible.</p>' :
                      '<p style="margin: 0;"><strong>📍 Return Instructions:</strong> Visit your nearest library branch during business hours to return this book.</p>'
                    }
                  </div>
                  
                  <div style="text-align: center;">
                    <a href="${Deno.env.get('SUPABASE_URL')?.replace('supabase.co', 'lovable.app') || '#'}/dashboard" class="action-button">
                      View My Borrowed Books
                    </a>
                  </div>
                  
                  <p style="margin-top: 30px; font-size: 14px; color: #666;">
                    Need to extend your borrowing period? Contact the library or visit your dashboard to request an extension.
                  </p>
                </div>
                
                <div class="footer">
                  <p>This is an automated reminder from Digital Library.</p>
                  <p>© ${new Date().getFullYear()} Digital Library. All rights reserved.</p>
                </div>
              </body>
            </html>
          `,
        });

        console.log(`Reminder sent to ${profile.email} for book "${book.title}"`);
        return emailResponse;
      } catch (error) {
        console.error(`Failed to send email to ${profile.email}:`, error);
        return null;
      }
    });

    const results = await Promise.allSettled(emailPromises);
    const successCount = results.filter(r => r.status === 'fulfilled' && r.value !== null).length;

    console.log(`Successfully sent ${successCount} reminders out of ${dueRecords.length}`);

    return new Response(
      JSON.stringify({ 
        message: 'Reminders processed',
        total: dueRecords.length,
        sent: successCount
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in send-due-date-reminders function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
