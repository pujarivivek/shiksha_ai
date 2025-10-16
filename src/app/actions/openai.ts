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
  promptAudioUri: string | null;
  hindiPrompt: string;
}> {
  const { word } = PronounceWordHindiPromptInputSchema.parse(input);

  // 1. Get Hinglish phonetic spelling from GPT-4o-mini
  const phoneticResponse = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content:
          'You are a linguistic assistant. For the given English word, provide a simple, phonetic spelling in Hinglish (Romanized Hindi) that captures an Indian accent pronunciation. Output only the phonetic spelling.',
      },
      {
        role: 'user',
        content: word,
      },
    ],
    max_tokens: 10,
  });

  const phoneticSpelling =
    phoneticResponse.choices[0].message.content?.trim() ?? word;

  // 2. Generate audio from the phonetic spelling
  const wordAudioResponse = await openai.audio.speech.create({
    model: 'gpt-4o-mini-tts',
    voice: 'shimmer',
    input: phoneticSpelling,
    speed: 0.85, // Adjust speed as needed
  });

  const wordAudioBuffer = Buffer.from(await wordAudioResponse.arrayBuffer());

  return {
    wordAudioUri: `data:audio/mpeg;base64,${wordAudioBuffer.toString(
      'base64'
    )}`,
    promptAudioUri: null,
    hindiPrompt: 'Listen and write the word.',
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
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are an AI handwriting analysis tool for children learning English. Your task is to analyze an image of a child's handwriting against a target word.

You must always respond with a valid JSON object. The JSON object MUST conform to the following schema:
${JSON.stringify(AnalyzeHandwritingAndProvideFeedbackOutputSchema)}

Your responsibilities are:
1.  **Determine Accuracy**: You MUST set the 'isCorrect' field to true if the handwriting exactly matches the target word, otherwise set it to false. This field is mandatory.
2.  **Provide Feedback**: Write encouraging feedback for the child in Hindi in the 'feedback' field.
3.  **Provide Correction**: If the handwriting is incorrect, provide the correct spelling in the 'correctWord' field.

Example JSON for an incorrect word:
{
  "isCorrect": false,
  "feedback": "बहुत अच्छा प्रयास! थोड़ा और अभ्यास करें।",
  "correctWord": "Apple"
}

Example JSON for a correct word:
{
  "isCorrect": true,
  "feedback": "शाबाश! आपने इसे सही लिखा।"
}`,
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `Analyze the handwriting and provide feedback in Hindi. The target word is: ${targetWord}`,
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
    model: 'gpt-4o-mini',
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
