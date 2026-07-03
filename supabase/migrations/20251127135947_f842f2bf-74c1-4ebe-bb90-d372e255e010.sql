-- Create a function to send availability notifications when book status changes
CREATE OR REPLACE FUNCTION notify_book_availability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  pending_count INTEGER;
BEGIN
  -- Check if status changed from unavailable to available
  IF OLD.status = 'unavailable' AND NEW.status = 'available' THEN
    -- Check if there are pending reservations
    SELECT COUNT(*) INTO pending_count
    FROM reservations
    WHERE book_id = NEW.id
    AND status = 'pending';
    
    -- If there are pending reservations, trigger the edge function
    IF pending_count > 0 THEN
      -- Call the edge function to send notifications
      PERFORM net.http_post(
        url := current_setting('app.settings.supabase_url') || '/functions/v1/send-availability-notification',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || current_setting('app.settings.supabase_anon_key')
        ),
        body := jsonb_build_object('bookId', NEW.id::text)
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on books table
DROP TRIGGER IF EXISTS trigger_notify_book_availability ON books;
CREATE TRIGGER trigger_notify_book_availability
  AFTER UPDATE OF status ON books
  FOR EACH ROW
  EXECUTE FUNCTION notify_book_availability();