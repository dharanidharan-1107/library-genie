import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookOpen, Download } from 'lucide-react';

interface BookCardProps {
  book: {
    id: string;
    title: string;
    author: string;
    description?: string;
    cover_image_url?: string;
    type: string;
    status: string;
    ebook_price?: number;
  };
  onBorrow?: () => void;
  onReserve?: () => void;
  onDownload?: () => void;
  onViewDetails?: () => void;
}

const BookCard = ({ book, onBorrow, onReserve, onDownload, onViewDetails }: BookCardProps) => {
  return (
    <Card className="h-full flex flex-col hover:shadow-lg transition-shadow duration-300 cursor-pointer" onClick={onViewDetails}>
      <CardHeader className="p-0">
        <div className="aspect-[3/4] bg-gradient-to-br from-primary/10 to-accent/10 rounded-t-lg overflow-hidden">
          {book.cover_image_url ? (
            <img
              src={book.cover_image_url}
              alt={book.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BookOpen className="w-16 h-16 text-muted-foreground/40" />
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-lg leading-tight line-clamp-2">{book.title}</h3>
          <Badge variant={book.status === 'available' ? 'default' : 'secondary'} className="shrink-0">
            {book.status}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground mb-3">{book.author}</p>
        {book.description && (
          <p className="text-sm text-muted-foreground/80 line-clamp-3">{book.description}</p>
        )}
      </CardContent>
      <CardFooter className="p-4 pt-0 flex flex-col gap-2">
        {book.status === 'available' && onBorrow && (
          <Button onClick={(e) => { e.stopPropagation(); onBorrow(); }} className="w-full">
            Borrow
          </Button>
        )}
        {book.status === 'unavailable' && onReserve && (
          <Button onClick={(e) => { e.stopPropagation(); onReserve(); }} variant="secondary" className="w-full">
            View Options
          </Button>
        )}
        {book.status === 'unavailable' && !onReserve && (book.type === 'ebook' || book.type === 'both') && onDownload && (
          <Button onClick={(e) => { e.stopPropagation(); onDownload(); }} variant="outline" className="w-full">
            <Download className="w-4 h-4 mr-2" />
            Buy E-book ${book.ebook_price?.toFixed(2) || '0.00'}
          </Button>
        )}
        {book.status === 'available' && (book.type === 'ebook' || book.type === 'both') && onDownload && (
          <Button onClick={(e) => { e.stopPropagation(); onDownload(); }} variant="outline" className="w-full">
            <Download className="w-4 h-4 mr-2" />
            Buy E-book ${book.ebook_price?.toFixed(2) || '0.00'}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};

export default BookCard;