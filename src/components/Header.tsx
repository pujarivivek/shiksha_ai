import Link from 'next/link';
import { BookOpenText } from 'lucide-react';

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold"
        >
          <BookOpenText className="h-6 w-6 text-primary" />
          <span className="font-headline">Shiksha AI</span>
        </Link>
      </div>
    </header>
  );
}
