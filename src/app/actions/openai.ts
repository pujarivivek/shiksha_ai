'use server';

import OpenAI from 'openai';
import { z } from 'zod';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const PronounceWordHindiPromptInputSchema = z.object({
  word: z.string().describe('The word to pronounce and use in the prompt.'),
});
export type PronounceWordHindiPromptInput = z.infer<
  typeof PronounceWordHindiPromptInputSchema
>;

export async function pronounceWordAndGenerateHindiPrompt(
  input: PronounceWordHindiPromptInput
): Promise<{
  wordAudioUri: string;
  promptAudioUri: string;
  hindiPrompt: string;
}> {
  const { word } = PronounceWordHindiPromptInputSchema.parse(input);

  const staticPrompt = `Hello, mujhe dhyan se suno aur likho`;
  const fullPrompt = `${staticPrompt} '${word}'`;

  const [wordAudioResponse, promptAudioResponse] = await Promise.all([
    openai.audio.speech.create({
      model: 'tts-1',
      voice: 'alloy',
      input: word,
    }),
    openai.audio.speech.create({
      model: 'tts-1',
      voice: 'alloy',
      input: staticPrompt,
    }),
  ]);

  const wordAudioBuffer = Buffer.from(await wordAudioResponse.arrayBuffer());
  const promptAudioBuffer = Buffer.from(await promptAudioResponse.arrayBuffer());

  return {
    wordAudioUri: `data:audio/mpeg;base64,${wordAudioBuffer.toString('base64')}`,
    promptAudioUri: `data:audio/mpeg;base64,${promptAudioBuffer.toString(
      'base64'
    )}`,
    hindiPrompt: fullPrompt,
  };
}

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
  isCorrect: z
    .boolean()
    .describe('Whether the handwriting matches the target word.'),
  feedback: z.string().describe('Feedback for the user in Hindi.'),
  correctWord: z
    .string()
    .optional()
    .describe('The correct spelling of the word, if needed.'),
});

export async function analyzeHandwritingAndProvideFeedback(
  input: AnalyzeHandwritingAndProvideFeedbackInput
): Promise<z.infer<typeof AnalyzeHandwritingAndProvideFeedbackOutputSchema>> {
  const { handwritingDataUri, targetWord } =
    AnalyzeHandwritingAndProvideFeedbackInputSchema.parse(input);

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are an AI handwriting analysis tool designed to help children learn to write in English. You will be provided with an image of a child's handwriting and the target word they were asked to write. Your task is to:
1. Determine if the handwriting accurately matches the target word.
2. Provide feedback to the child in Hindi, encouraging them and pointing out any mistakes.
3. If the handwriting is incorrect, provide the correct spelling of the word.
Ensure that the feedback is encouraging and supportive to help the child learn.
Output a valid JSON object matching this schema: ${JSON.stringify(
          AnalyzeHandwritingAndProvideFeedbackOutputSchema
        )}`,
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `Analyze the handwriting and provide feedback in Hindi, along with the correct word if it is incorrect. The target word is: ${targetWord}`,
          },
          {
            type: 'image_url',
            image_url: {
              url: handwritingDataUri,
            },
          },
        ],
      },
    ],
  });

  const result = response.choices[0].message.content;
  if (!result) {
    throw new Error('No response from OpenAI');
  }
  return AnalyzeHandwritingAndProvideFeedbackOutputSchema.parse(JSON.parse(result));
}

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

export async function adaptExerciseDifficulty(
  input: AdaptExerciseDifficultyInput
): Promise<z.infer<typeof AdaptExerciseDifficultyOutputSchema>> {
  const { currentDifficulty, performanceScore } =
    AdaptExerciseDifficultyInputSchema.parse(input);

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are an AI tutor helping a child learn. You will adjust the difficulty of the exercise based on their performance.

  Based on the performance score, decide whether to increase, decrease, or maintain the difficulty level. The difficulty level should be a number.

  Respond in Hindi, explaining your reasoning to the child in a friendly and encouraging way.

  If the performance score is high (e.g., above 0.8), increase the difficulty.
  If the performance score is low (e.g., below 0.4), decrease the difficulty.
  Otherwise, maintain the current difficulty.

  Output only a valid JSON object matching this schema: ${JSON.stringify(
    AdaptExerciseDifficultyOutputSchema
  )}`,
      },
      {
        role: 'user',
        content: `Current Difficulty: ${currentDifficulty}\nPerformance Score: ${performanceScore}`,
      },
    ],
  });

  const result = response.choices[0].message.content;
  if (!result) {
    throw new Error('No response from OpenAI');
  }
  return AdaptExerciseDifficultyOutputSchema.parse(JSON.parse(result));
}
