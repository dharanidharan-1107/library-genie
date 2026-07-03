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
    const { userEmail, userName, bookTitle, bookId, downloadLink, amount } = await req.json();

    console.log('Sending purchase confirmation email to:', userEmail);

    // Send email using Resend
    const emailResponse = await resend.emails.send({
      from: 'Digital Library <onboarding@resend.dev>',
      to: [userEmail],
      subject: `Your E-Book Purchase: ${bookTitle}`,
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
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
              .book-details {
                background: white;
                padding: 20px;
                border-radius: 8px;
                margin: 20px 0;
                border-left: 4px solid #667eea;
              }
              .download-button {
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
              .price {
                font-size: 24px;
                color: #667eea;
                font-weight: bold;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>📚 Purchase Successful!</h1>
              <p>Thank you for your purchase, ${userName}!</p>
            </div>
            
            <div class="content">
              <p>Your e-book purchase has been completed successfully. You can now download and enjoy your book!</p>
              
              <div class="book-details">
                <h2 style="margin-top: 0; color: #667eea;">📖 ${bookTitle}</h2>
                <p><strong>Amount Paid:</strong> <span class="price">₹${amount.toFixed(2)}</span></p>
                <p><strong>Payment Status:</strong> <span style="color: #10b981;">✓ Completed</span></p>
              </div>
              
              <div style="text-align: center;">
                <a href="${downloadLink}" class="download-button">
                  ⬇️ Download Your E-Book
                </a>
              </div>
              
              <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin-top: 20px;">
                <p style="margin: 0;"><strong>💡 Tip:</strong> Save this email for future reference. You can always download your e-book again using the link above.</p>
              </div>
              
              <p style="margin-top: 30px;">If you have any questions or issues with your download, please don't hesitate to contact our support team.</p>
              
              <p>Happy reading! 📚✨</p>
            </div>
            
            <div class="footer">
              <p>This is an automated message from Digital Library.</p>
              <p>© ${new Date().getFullYear()} Digital Library. All rights reserved.</p>
            </div>
          </body>
        </html>
      `,
    });

    console.log('Email sent successfully:', emailResponse);

    return new Response(
      JSON.stringify({ success: true, emailId: emailResponse.data?.id }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error sending purchase email:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
