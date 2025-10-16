'use server';

/**
 * @fileOverview Analyzes handwriting and provides feedback to the user.
 *
 * - analyzeHandwritingAndProvideFeedback - A function that handles the handwriting analysis and feedback process.
 * - AnalyzeHandwritingAndProvideFeedbackInput - The input type for the analyzeHandwritingAndProvideFeedback function.
 * - AnalyzeHandwritingAndProvideFeedbackOutput - The return type for the analyzeHandwritingAndProvideFeedback function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeHandwritingAndProvideFeedbackInputSchema = z.object({
  handwritingDataUri: z
    .string()
    .describe(
      "A data URI of the user's handwriting, must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
  targetWord: z.string().describe('The word the user was asked to write.'),
});
export type AnalyzeHandwritingAndProvideFeedbackInput = z.infer<
  typeof AnalyzeHandwritingAndProvideFeedbackInputSchema
>;

const AnalyzeHandwritingAndProvideFeedbackOutputSchema = z.object({
  isCorrect: z.boolean().describe('Whether the handwriting matches the target word.'),
  feedback: z.string().describe('Feedback for the user in Hindi.'),
  correctWord: z.string().optional().describe('The correct spelling of the word, if needed.'),
});
export type AnalyzeHandwritingAndProvideFeedbackOutput = z.infer<
  typeof AnalyzeHandwritingAndProvideFeedbackOutputSchema
>;

export async function analyzeHandwritingAndProvideFeedback(
  input: AnalyzeHandwritingAndProvideFeedbackInput
): Promise<AnalyzeHandwritingAndProvideFeedbackOutput> {
  return analyzeHandwritingAndProvideFeedbackFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeHandwritingAndProvideFeedbackPrompt',
  input: {schema: AnalyzeHandwritingAndProvideFeedbackInputSchema},
  output: {schema: AnalyzeHandwritingAndProvideFeedbackOutputSchema},
  prompt: `You are an AI handwriting analysis tool designed to help children learn to write in English.

You will be provided with an image of a child's handwriting and the target word they were asked to write.

Your task is to:

1.  Determine if the handwriting accurately matches the target word.
2.  Provide feedback to the child in Hindi, encouraging them and pointing out any mistakes.
3.  If the handwriting is incorrect, provide the correct spelling of the word.

Here is the handwriting sample:
{{media url=handwritingDataUri}}

Here is the target word:
{{targetWord}}

Analyze the handwriting and provide feedback in Hindi, along with the correct word if it is incorrect.  The isCorrect field should be set to true or false appropriately.

Ensure that the feedback is encouraging and supportive to help the child learn.

Output format: 
{
  "isCorrect": boolean,
  "feedback": string, // Feedback in Hindi
  "correctWord": string? // Only include if the word is incorrect
}
`,
});

const analyzeHandwritingAndProvideFeedbackFlow = ai.defineFlow(
  {
    name: 'analyzeHandwritingAndProvideFeedbackFlow',
    inputSchema: AnalyzeHandwritingAndProvideFeedbackInputSchema,
    outputSchema: AnalyzeHandwritingAndProvideFeedbackOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
