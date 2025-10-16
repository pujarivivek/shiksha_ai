import Link from 'next/link';
import Image from 'next/image';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PlaceHolderImages } from '@/lib/placeholder-images';

export default function Home() {
  const writingExerciseImage = PlaceHolderImages.find(
    (img) => img.id === 'writing-exercise'
  );

  return (
    <div className="container mx-auto px-4 py-8 md:px-6 md:py-12">
      <h1 className="mb-8 text-center font-headline text-3xl font-bold md:mb-12 md:text-4xl">
        Choose an Exercise
      </h1>
      <div className="grid grid-cols-1 justify-center gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card className="group w-full max-w-sm transform-gpu overflow-hidden transition-all duration-300 hover:-translate-y-2 hover:shadow-xl">
          <Link href="/exercise" className="flex h-full flex-col">
            <CardHeader className="p-0">
              {writingExerciseImage && (
                <div className="overflow-hidden">
                  <Image
                    src={writingExerciseImage.imageUrl}
                    alt={writingExerciseImage.description}
                    width={600}
                    height={400}
                    className="h-48 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    data-ai-hint={writingExerciseImage.imageHint}
                  />
                </div>
              )}
              <div className="p-6">
                <CardTitle className="font-headline text-2xl">
                  Writing Practice
                </CardTitle>
                <CardDescription>
                  Learn to read and write new words.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-grow flex-col justify-between p-6 pt-0">
              <p className="mb-4 text-muted-foreground">
                Listen to the word, see how it's written, and try writing it
                yourself! The AI will help you along the way.
              </p>
              <Button className="mt-auto w-full">
                Start Learning <ArrowRight className="ml-2" />
              </Button>
            </CardContent>
          </Link>
        </Card>
      </div>
    </div>
  );
}
