import type { Metadata } from 'next';
import { Toaster } from '@/components/ui/toaster';

export const metadata: Metadata = {
  title: 'Shiksha AI - Exercise',
  description: 'AI-powered learning for children',
};

export default function ExerciseLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="h-screen overflow-hidden bg-background text-foreground">
      {children}
      <Toaster />
    </div>
  );
}
