-- Create function to automatically calculate fines on book return
CREATE OR REPLACE FUNCTION calculate_late_fine()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  days_overdue INTEGER;
  fine_per_day NUMERIC := 1.00; -- $1 per day overdue
BEGIN
  -- Only calculate fine if return_date is being set (book is being returned)
  IF NEW.return_date IS NOT NULL AND OLD.return_date IS NULL THEN
    -- Calculate days overdue (only if returned after due date)
    IF NEW.return_date > NEW.due_date THEN
      days_overdue := EXTRACT(DAY FROM (NEW.return_date - NEW.due_date));
      NEW.fine := days_overdue * fine_per_day;
      
      -- Log the fine calculation
      RAISE NOTICE 'Fine calculated: % days overdue = $%', days_overdue, NEW.fine;
    ELSE
      -- Book returned on time, no fine
      NEW.fine := 0;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on borrow_records table
DROP TRIGGER IF EXISTS trigger_calculate_late_fine ON borrow_records;
CREATE TRIGGER trigger_calculate_late_fine
  BEFORE UPDATE OF return_date ON borrow_records
  FOR EACH ROW
  EXECUTE FUNCTION calculate_late_fine();