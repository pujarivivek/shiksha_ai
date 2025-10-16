'use server';

/**
 * @fileOverview A flow that adjusts the exercise difficulty based on the child's performance.
 *
 * - adaptExerciseDifficulty - A function that adjusts the exercise difficulty.
 * - AdaptExerciseDifficultyInput - The input type for the adaptExerciseDifficulty function.
 * - AdaptExerciseDifficultyOutput - The return type for the adaptExerciseDifficulty function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AdaptExerciseDifficultyInputSchema = z.object({
  currentDifficulty: z
    .number()
    .describe('The current difficulty level of the exercise.'),
  performanceScore: z
    .number()
    .describe(
      'A score representing the childs performance in the current exercise. Higher score indicates better performance.'
    ),
});
export type AdaptExerciseDifficultyInput = z.infer<
  typeof AdaptExerciseDifficultyInputSchema
>;

const AdaptExerciseDifficultyOutputSchema = z.object({
  newDifficulty: z
    .number()
    .describe(
      'The new difficulty level of the exercise, adjusted based on the childs performance.'
    ),
  reasoning: z
    .string()
    .describe(
      'The reasoning behind the adjusted difficulty level, explained in a way that is understandable for a child in Hindi.'
    ),
});
export type AdaptExerciseDifficultyOutput = z.infer<
  typeof AdaptExerciseDifficultyOutputSchema
>;

export async function adaptExerciseDifficulty(
  input: AdaptExerciseDifficultyInput
): Promise<AdaptExerciseDifficultyOutput> {
  return adaptExerciseDifficultyFlow(input);
}

const prompt = ai.definePrompt({
  name: 'adaptExerciseDifficultyPrompt',
  input: {schema: AdaptExerciseDifficultyInputSchema},
  output: {schema: AdaptExerciseDifficultyOutputSchema},
  prompt: `You are an AI tutor helping a child learn. You will adjust the difficulty of the exercise based on their performance.

  Current Difficulty: {{{currentDifficulty}}}
  Performance Score: {{{performanceScore}}}

  Based on the performance score, decide whether to increase, decrease, or maintain the difficulty level. The difficulty level should be a number.

  Respond in Hindi, explaining your reasoning to the child in a friendly and encouraging way.

  If the performance score is high (e.g., above 0.8), increase the difficulty.
  If the performance score is low (e.g., below 0.4), decrease the difficulty.
  Otherwise, maintain the current difficulty.

  Output the new difficulty level and your reasoning in Hindi.

  {
    "newDifficulty": <new difficulty level>,
    "reasoning": <reasoning in Hindi>
  }`,
});

const adaptExerciseDifficultyFlow = ai.defineFlow(
  {
    name: 'adaptExerciseDifficultyFlow',
    inputSchema: AdaptExerciseDifficultyInputSchema,
    outputSchema: AdaptExerciseDifficultyOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
