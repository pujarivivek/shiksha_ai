'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { words, Word } from '@/lib/words';
import { HandwritingCanvas } from './HandwritingCanvas';
import { Button } from './ui/button';
import {
  Loader2,
  Volume2,
  ArrowRight,
  Check,
  Sparkles,
  Rabbit,
  Turtle,
  RefreshCw,
  Home,
} from 'lucide-react';
import {
  pronounceWordAndGenerateHindiPrompt,
  analyzeHandwritingAndProvideFeedback,
  adaptExerciseDifficulty,
} from '@/app/actions/openai';
import { Progress } from './ui/progress';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import Link from 'next/link';

type ExerciseState =
  | 'loading'
  | 'intro'
  | 'listening'
  | 'writing'
  | 'checking'
  | 'feedback'
  | 'retry'
  | 'finished';

type Feedback = {
  isCorrect: boolean;
  feedback: string;
  correctWord?: string;
};

export function ExerciseClient() {
  const [exerciseState, setExerciseState] =
    useState<ExerciseState>('loading');
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [wordAudioUri, setWordAudioUri] = useState<string | null>(null);
  const [promptAudioUri, setPromptAudioUri] = useState<string | null>(null);
  const [hindiPrompt, setHindiPrompt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isCanvasEmpty, setIsCanvasEmpty] = useState(true);
  const [difficulty, setDifficulty] = useState(1);
  const [performanceHistory, setPerformanceHistory] = useState<boolean[]>([]);
  const [sessionWords, setSessionWords] = useState<Word[]>([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);

  const wordAudioRef = useRef<HTMLAudioElement>(null);
  const promptAudioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();
  const playCountRef = useRef(0);

  const getWordsForDifficulty = useCallback((level: number) => {
    const availableWords = words.filter((w) => w.difficulty === level);
    return availableWords.sort(() => 0.5 - Math.random()).slice(0, 5);
  }, []);

  const startNewSession = useCallback(
    (level: number) => {
      setExerciseState('loading');
      const newWords = getWordsForDifficulty(level);
      if (newWords.length === 0) {
        setExerciseState('finished');
        return;
      }
      setSessionWords(newWords);
      setCurrentWordIndex(0);
      setCurrentWord(newWords[0]);
      setPerformanceHistory([]);
      setExerciseState('intro');
    },
    [getWordsForDifficulty]
  );

  useEffect(() => {
    startNewSession(difficulty);
  }, [difficulty, startNewSession]);

  const loadWord = useCallback(
    async (word: string) => {
      if (!word) return;
      setExerciseState('loading');
      try {
        const { wordAudioUri, promptAudioUri, hindiPrompt } =
          await pronounceWordAndGenerateHindiPrompt({ word });
        setWordAudioUri(wordAudioUri);
        setPromptAudioUri(promptAudioUri);
        setHindiPrompt(hindiPrompt);
        setExerciseState('listening');
      } catch (error) {
        console.error('Error loading word:', error);
        toast({
          variant: 'destructive',
          title: 'Oh no! Something went wrong.',
          description: "We couldn't load the word. Please try again later.",
        });
        setExerciseState('feedback');
      }
    },
    [toast]
  );

  useEffect(() => {
    if (exerciseState === 'intro' && currentWord) {
      loadWord(currentWord.word);
    }
  }, [exerciseState, currentWord, loadWord]);

  useEffect(() => {
    if (exerciseState === 'listening' && wordAudioRef.current && wordAudioUri) {
      playCountRef.current = 0; // Reset play count
      wordAudioRef.current.play().catch((e) => console.error('Audio play failed', e));
    } else if (exerciseState === 'listening' && promptAudioRef.current && promptAudioUri) {
      promptAudioRef.current.play().catch((e) => console.error('Audio play failed', e));
    }
  }, [exerciseState, promptAudioUri, wordAudioUri]);

  const handleListenAgain = () => {
    if (wordAudioRef.current) {
        playCountRef.current = 0; // Reset play count
        wordAudioRef.current.play().catch((e) => console.error('Audio play failed', e));
    } else if (promptAudioRef.current) {
        promptAudioRef.current.play().catch((e) => console.error('Audio play failed', e));
    }
  };

  const handlePromptAudioEnd = () => {
    if (wordAudioRef.current) {
        playCountRef.current = 0; // Reset play count
        wordAudioRef.current.play().catch((e) => console.error('Audio play failed', e));
    }
  }

  const handleWordAudioEnd = () => {
    playCountRef.current += 1;
    if (playCountRef.current < 2) {
      // Play again after a short delay
      setTimeout(() => {
        wordAudioRef.current?.play().catch((e) => console.error('Audio play failed on second attempt', e));
      }, 750); // 750ms delay
    } else {
      // After playing twice, move to writing state
      setExerciseState('writing');
    }
  };

  const handleCheck = async () => {
    if (!canvasRef.current || !currentWord) return;
    setExerciseState('checking');

    const handwritingDataUri = canvasRef.current.toDataURL('image/png');

    try {
      const result = await analyzeHandwritingAndProvideFeedback({
        handwritingDataUri,
        targetWord: currentWord.word,
      });
      setFeedback(result);
      if (result.isCorrect) {
        setPerformanceHistory((prev) => [...prev, true]);
        setExerciseState('feedback');
      } else {
        setExerciseState('retry');
      }
    } catch (error) {
      console.error('Error checking handwriting:', error);
      toast({
        variant: 'destructive',
        title: 'Oh no! Something went wrong.',
        description: "We couldn't check your writing. Please try again.",
      });
      setExerciseState('writing');
    }
  };

  const handleTryAgain = () => {
    setFeedback(null);
    clearCanvas();
    setExerciseState('writing');
  };

  const handleNext = async () => {
    setFeedback(null);
    clearCanvas();
     if (!feedback?.isCorrect) {
      setPerformanceHistory((prev) => [...prev, false]);
    }

    if (currentWordIndex < sessionWords.length - 1) {
      const nextIndex = currentWordIndex + 1;
      setCurrentWordIndex(nextIndex);
      setCurrentWord(sessionWords[nextIndex]);
      setExerciseState('intro');
    } else {
      setExerciseState('loading');
      const score =
        performanceHistory.length > 0
          ? performanceHistory.reduce((acc, curr) => acc + (curr ? 1 : 0), 0) /
            performanceHistory.length
          : 0;

      try {
        const { newDifficulty, reasoning } = await adaptExerciseDifficulty({
          currentDifficulty: difficulty,
          performanceScore: score,
        });

        const nextDifficulty = Math.max(1, Math.min(3, Math.round(newDifficulty)));

        if (nextDifficulty !== difficulty) {
          let titleIcon;
          if (nextDifficulty > difficulty) {
            titleIcon = <Rabbit className="mr-2 inline-block" />;
          } else if (nextDifficulty < difficulty) {
            titleIcon = <Turtle className="mr-2 inline-block" />;
          }

          toast({
            title: (
              <div className="flex items-center">
                {titleIcon}Difficulty Level Changed!
              </div>
            ),
            description: reasoning,
            duration: 5000,
          });
        }
        setDifficulty(nextDifficulty);
      } catch (error) {
        console.error("Error adapting difficulty:", error);
        toast({
            variant: "destructive",
            title: "Could not adapt difficulty.",
            description: "Continuing with the same level.",
        });
        setDifficulty(d => d); // Re-trigger useEffect to start new session on same level
      }
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const context = canvas.getContext('2d');
      if (context) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        setIsCanvasEmpty(true);
      }
    }
  };

  const progressValue =
    sessionWords.length > 0
      ? ((currentWordIndex + 1) / sessionWords.length) * 100
      : 0;

  return (
    <div className="flex h-screen w-screen">
       <Link href="/" className="absolute left-4 top-4 z-10">
          <Button variant="ghost" size="icon">
            <Home className="h-6 w-6" />
          </Button>
        </Link>
        {exerciseState !== 'loading' && exerciseState !== 'finished' && sessionWords.length > 0 && (
          <div className="absolute left-1/2 top-4 w-1/4 -translate-x-1/2">
            <Progress value={progressValue} className="w-full" />
            <p className="mt-2 text-center text-sm text-muted-foreground">
              Word {currentWordIndex + 1} of {sessionWords.length}
            </p>
          </div>
        )}

      <div className="flex w-1/2 flex-col items-center justify-center bg-white p-8">
        <HandwritingCanvas
          canvasRef={canvasRef}
          onDrawingChange={setIsCanvasEmpty}
          width={500}
          height={300}
          className="max-w-full"
        />
      </div>
      <div className={cn("flex w-1/2 flex-col items-center justify-center bg-blue-50 p-8 text-center transition-opacity duration-300", exerciseState === 'loading' && 'opacity-50')}>
        {exerciseState === 'loading' && <Loader2 className="h-16 w-16 animate-spin text-primary" />}
        {(exerciseState === 'listening' || exerciseState === 'writing') && currentWord && (
          <div className="flex flex-col items-center gap-8">
            <h1 className="text-3xl font-bold">{hindiPrompt}</h1>
            {/* The word is intentionally not displayed to encourage listening */}
            <Button variant="ghost" size="icon" onClick={handleListenAgain} className="h-20 w-20">
              <Volume2 className="h-12 w-12 text-primary" />
            </Button>
            {exerciseState === 'writing' && (
              <Button onClick={handleCheck} disabled={isCanvasEmpty} size="lg" className="mt-8 w-64">
                Check my writing <Check className="ml-2" />
              </Button>
            )}
          </div>
        )}
        {exerciseState === 'checking' && (
           <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-16 w-16 animate-spin text-primary" />
              <p className="font-headline text-2xl text-muted-foreground">Checking your work...</p>
            </div>
        )}
        {exerciseState === 'feedback' && feedback?.isCorrect && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="rounded-full bg-green-100 p-4">
                <Check className="h-24 w-24 text-green-500" />
            </div>
            <p className="font-headline text-4xl font-bold">{feedback.feedback}</p>
             <Button onClick={handleNext} size="lg" className="mt-4 w-64">
                Next <ArrowRight className="ml-2" />
              </Button>
          </div>
        )}
        {exerciseState === 'retry' && feedback && !feedback.isCorrect && (
           <div className="flex flex-col items-center gap-4 text-center">
              <p className="font-headline text-3xl">{feedback.feedback}</p>
              <p className="text-2xl text-muted-foreground">This is how you write it:</p>
              <p className="rounded-lg bg-accent/20 p-4 font-headline text-6xl font-bold">{feedback.correctWord}</p>
              <p className="text-2xl text-muted-foreground">Now you try again!</p>
              <Button onClick={handleTryAgain} size="lg" className="mt-4 w-64">
                Try Again <RefreshCw className="ml-2" />
              </Button>
              <Button onClick={handleNext} variant="outline" size="lg" className="mt-4 w-64">
                Skip <ArrowRight className="ml-2" />
              </Button>
           </div>
        )}
         {exerciseState === 'finished' && (
            <div className="flex flex-col items-center gap-4 text-center">
                <Sparkles className="h-24 w-24 text-accent" />
                <h2 className="font-headline text-4xl font-bold">Congratulations!</h2>
                <p className="text-xl text-muted-foreground">You have completed all the exercises.</p>
                <Button onClick={() => setDifficulty(1)} size="lg" className="mt-4 w-64">
                    Start Over <RefreshCw className="ml-2" />
                </Button>
            </div>
         )}
      </div>
      
      {promptAudioUri && (
        <audio ref={promptAudioRef} src={promptAudioUri} onEnded={handlePromptAudioEnd} hidden />
      )}
      {wordAudioUri && (
        <audio ref={wordAudioRef} src={wordAudioUri} onEnded={handleWordAudioEnd} hidden />
      )}
    </div>
  );
}
