'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { words, Word } from '@/lib/words';
import { HandwritingCanvas } from './HandwritingCanvas';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import {
  Loader2,
  Volume2,
  ArrowRight,
  Check,
  X,
  Sparkles,
  Rabbit,
  Turtle,
  RefreshCw,
} from 'lucide-react';
import { pronounceWordAndGenerateHindiPrompt } from '@/ai/flows/pronounce-word-hindi-prompt';
import { analyzeHandwritingAndProvideFeedback } from '@/ai/flows/analyze-handwriting-feedback';
import { adaptExerciseDifficulty } from '@/ai/flows/adapt-exercise-difficulty';
import { Progress } from './ui/progress';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type ExerciseState =
  | 'loading'
  | 'intro'
  | 'listening'
  | 'writing'
  | 'checking'
  | 'feedback'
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
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [hindiPrompt, setHindiPrompt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isCanvasEmpty, setIsCanvasEmpty] = useState(true);
  const [difficulty, setDifficulty] = useState(1);
  const [performanceHistory, setPerformanceHistory] = useState<boolean[]>([]);
  const [sessionWords, setSessionWords] = useState<Word[]>([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { toast } = useToast();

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
        const { audioUri, hindiPrompt } =
          await pronounceWordAndGenerateHindiPrompt({ word });
        setAudioUri(audioUri);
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
    if (exerciseState === 'listening' && audioRef.current && audioUri) {
      audioRef.current.play().catch((e) => console.error('Audio play failed', e));
    }
  }, [exerciseState, audioUri]);

  const handleListenAgain = () => {
    if (audioRef.current) {
      audioRef.current.play().catch((e) => console.error('Audio play failed', e));
    }
  };

  const handleAudioEnd = () => {
    setExerciseState('writing');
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
      setPerformanceHistory((prev) => [...prev, result.isCorrect]);
      setExerciseState('feedback');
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

  const handleNext = async () => {
    setFeedback(null);
    clearCanvas();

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
        const scale = window.devicePixelRatio || 1;
        context.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
        setIsCanvasEmpty(true);
      }
    }
  };

  const progressValue =
    sessionWords.length > 0
      ? ((currentWordIndex + 1) / sessionWords.length) * 100
      : 0;
  
  const cardContent = () => {
    switch (exerciseState) {
        case 'loading':
            return <Loader2 className="h-16 w-16 animate-spin text-primary" />;

        case 'listening':
        case 'writing':
            return currentWord && (
                <>
                  <div className="text-center">
                    {currentWord.difficulty < 3 ? (
                      <h2 className="mb-4 text-center font-headline text-5xl font-bold md:text-7xl h-[88px] flex items-center">{currentWord.word}</h2>
                    ) : (
                      <div className="mb-4 flex h-[88px] items-center justify-center">
                        <p className="text-2xl text-muted-foreground">Listen carefully...</p>
                      </div>
                    )}
                    <Button variant="ghost" size="icon" onClick={handleListenAgain}>
                      <Volume2 className="h-8 w-8 text-primary" />
                    </Button>
                  </div>
                  
                  <p className="font-headline text-xl text-muted-foreground">{hindiPrompt}</p>

                  <HandwritingCanvas
                    canvasRef={canvasRef}
                    onDrawingChange={setIsCanvasEmpty}
                    width={700}
                    height={250}
                    className="max-w-full"
                  />
                  
                  <Button onClick={handleCheck} disabled={isCanvasEmpty || exerciseState !== 'writing'} size="lg" className="w-64">
                    Check my writing <Check className="ml-2" />
                  </Button>
                </>
            );

        case 'checking':
            return (
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="h-16 w-16 animate-spin text-primary" />
                  <p className="font-headline text-2xl text-muted-foreground">Checking your work...</p>
                </div>
            );

        case 'feedback':
            return feedback && (
                <div className="flex flex-col items-center gap-4 text-center">
                    {feedback.isCorrect ? (
                      <div className="rounded-full bg-green-100 p-4">
                        <Check className="h-24 w-24 text-green-500" />
                      </div>
                    ) : (
                        <div className="rounded-full bg-red-100 p-4">
                            <X className="h-24 w-24 text-red-500" />
                        </div>
                    )}
                  <p className="font-headline text-3xl">{feedback.feedback}</p>
                  {!feedback.isCorrect && feedback.correctWord && (
                    <div className="flex items-center gap-4">
                        <p className="text-2xl text-muted-foreground">The correct word is:</p>
                        <p className="rounded-lg bg-accent/20 p-4 font-headline text-4xl font-bold">{feedback.correctWord}</p>
                    </div>
                  )}
                  <Button onClick={handleNext} size="lg" className="mt-4 w-64">
                    Next <ArrowRight className="ml-2" />
                  </Button>
                </div>
            );
        
        case 'finished':
            return (
                <div className="flex flex-col items-center gap-4 text-center">
                    <Sparkles className="h-24 w-24 text-accent" />
                    <h2 className="font-headline text-4xl font-bold">Congratulations!</h2>
                    <p className="text-xl text-muted-foreground">You have completed all the exercises.</p>
                    <Button onClick={() => setDifficulty(1)} size="lg" className="mt-4 w-64">
                        Start Over <RefreshCw className="ml-2" />
                    </Button>
                </div>
            );

        default:
            return null;
    }
  }


  return (
    <div className="container mx-auto flex flex-col items-center px-4 py-8 md:px-6">
      {exerciseState !== 'loading' && exerciseState !== 'finished' && sessionWords.length > 0 && (
        <div className="mb-4 w-full max-w-4xl">
          <Progress value={progressValue} className="w-full" />
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Word {currentWordIndex + 1} of {sessionWords.length}
          </p>
        </div>
      )}

      <Card className="w-full max-w-4xl">
        <CardContent className={cn("flex flex-col items-center justify-center gap-6 p-4 md:p-8 min-h-[600px] transition-opacity duration-300", exerciseState === 'loading' && 'opacity-50')}>
          {cardContent()}
        </CardContent>
      </Card>
      {audioUri && (
        <audio ref={audioRef} src={audioUri} onEnded={handleAudioEnd} hidden />
      )}
    </div>
  );
}
