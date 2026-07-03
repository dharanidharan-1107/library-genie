import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { CreditCard, Smartphone, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface PaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  bookTitle: string;
  onPaymentSuccess: () => void;
}

const PaymentDialog = ({ open, onOpenChange, amount, bookTitle, onPaymentSuccess }: PaymentDialogProps) => {
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [processing, setProcessing] = useState(false);

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handlePayment = async () => {
    if (!window.Razorpay) {
      toast.error('Payment gateway not loaded. Please refresh and try again.');
      return;
    }

    setProcessing(true);

    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('Please login to continue');
        setProcessing(false);
        return;
      }

      // Get book details
      const { data: book } = await supabase
        .from('books')
        .select('id')
        .eq('title', bookTitle)
        .single();

      if (!book) {
        toast.error('Book not found');
        setProcessing(false);
        return;
      }

      // Create payment order
      const { data: orderData, error: orderError } = await supabase.functions.invoke('create-payment-order', {
        body: {
          amount,
          bookId: book.id,
          bookTitle,
        },
      });

      if (orderError || !orderData) {
        console.error('Order creation error:', orderError);
        toast.error('Failed to create payment order');
        setProcessing(false);
        return;
      }

      // Configure Razorpay options
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Digital Library',
        description: `Payment for ${bookTitle}`,
        order_id: orderData.orderId,
        handler: async function (response: any) {
          // Verify payment
          const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-payment', {
            body: {
              razorpayPaymentId: response.razorpay_payment_id,
              razorpayOrderId: response.razorpay_order_id,
              razorpaySignature: response.razorpay_signature,
              bookId: book.id,
              userId: user.id,
              amount,
            },
          });

          if (verifyError || !verifyData?.verified) {
            toast.error('Payment verification failed');
            setProcessing(false);
            return;
          }

          toast.success('Payment successful! Check your email for the download link.');
          onPaymentSuccess();
          onOpenChange(false);
          setProcessing(false);
        },
        prefill: {
          email: user.email,
        },
        theme: {
          color: '#3399cc',
        },
        modal: {
          ondismiss: function() {
            setProcessing(false);
          }
        }
      };

      const razorpayInstance = new window.Razorpay(options);
      razorpayInstance.open();
    } catch (error) {
      console.error('Payment error:', error);
      toast.error('Payment failed. Please try again.');
      setProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Complete Payment</DialogTitle>
          <DialogDescription>
            Pay ₹{amount.toFixed(2)} for "{bookTitle}"
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="flex items-center space-x-3 p-4 border rounded-lg">
            <CreditCard className="w-5 h-5 text-primary" />
            <div className="flex-1">
              <div className="font-semibold">Razorpay Secure Payment</div>
              <div className="text-sm text-muted-foreground">
                Pay securely with UPI, Cards, Net Banking, and more
              </div>
            </div>
          </div>

          <div className="bg-muted/30 p-4 rounded-lg space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Book:</span>
              <span className="font-medium">{bookTitle}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Amount:</span>
              <span className="font-semibold text-lg">₹{amount.toFixed(2)}</span>
            </div>
          </div>

          <Button
            onClick={handlePayment}
            disabled={processing}
            className="w-full"
            size="lg"
          >
            {processing ? 'Opening Payment Gateway...' : `Proceed to Pay ₹${amount.toFixed(2)}`}
          </Button>

          <p className="text-xs text-center text-muted-foreground">
            Powered by Razorpay • Secure payment processing
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentDialog;
