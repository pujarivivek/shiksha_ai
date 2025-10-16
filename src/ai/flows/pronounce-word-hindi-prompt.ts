'use server';

/**
 * @fileOverview A flow to pronounce a word and provide the next instruction in Hindi.
 *
 * - pronounceWordAndGenerateHindiPrompt - A function that handles the process of pronouncing a word and generating a Hindi prompt.
 * - PronounceWordHindiPromptInput - The input type for the pronounceWordAndGenerateHindiPrompt function.
 * - PronounceWordHindiPromptOutput - The return type for the pronounceWordAndGenerateHindiPrompt function.
 */

import {ai} from '@/ai/genkit';
import {googleAI} from '@genkit-ai/google-genai';
import {z} from 'genkit';
import wav from 'wav';

const PronounceWordHindiPromptInputSchema = z.object({
  word: z.string().describe('The word to pronounce and use in the prompt.'),
});
export type PronounceWordHindiPromptInput = z.infer<typeof PronounceWordHindiPromptInputSchema>;

const PronounceWordHindiPromptOutputSchema = z.object({
  wordAudioUri: z.string().describe('The audio URI of the pronounced word in WAV format.'),
  promptAudioUri: z.string().describe('The audio URI of the Hindi prompt in WAV format.'),
  hindiPrompt: z.string().describe('The next instruction in Hindi.'),
});
export type PronounceWordHindiPromptOutput = z.infer<typeof PronounceWordHindiPromptOutputSchema>;

export async function pronounceWordAndGenerateHindiPrompt(
  input: PronounceWordHindiPromptInput
): Promise<PronounceWordHindiPromptOutput> {
  return pronounceWordHindiPromptFlow(input);
}

const pronounceWordHindiPromptFlow = ai.defineFlow(
  {
    name: 'pronounceWordHindiPromptFlow',
    inputSchema: PronounceWordHindiPromptInputSchema,
    outputSchema: PronounceWordHindiPromptOutputSchema,
  },
  async input => {
    const {word} = input;

    const staticPrompt = `Hello, mujhe dhyan se suno aur likho`;
    const fullPrompt = `${staticPrompt} '${word}'`;

    const [wordAudioResult, promptAudioResult] = await Promise.all([
      // Generate audio for just the word
      ai.generate({
        model: googleAI.model('gemini-2.5-flash-preview-tts'),
        prompt: word,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Algenib' },
            },
          },
        },
      }),
      // Generate audio for the static part of the prompt
      ai.generate({
        model: googleAI.model('gemini-2.5-flash-preview-tts'),
        prompt: staticPrompt,
        config: {
          responseModalities: ['AUDIO'],
           speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Algenib' },
            },
          },
        },
      }),
    ]);
    
    const { media: wordAudio } = wordAudioResult;
    const { media: promptAudio } = promptAudioResult;

    if (!wordAudio) {
      throw new Error('No audio returned for the word pronunciation.');
    }
    if (!promptAudio) {
      throw new Error('No audio returned for the prompt pronunciation.');
    }

    const wordAudioBuffer = Buffer.from(
      wordAudio.url.substring(wordAudio.url.indexOf(',') + 1),
      'base64'
    );
    const wordAudioUri = 'data:audio/wav;base64,' + (await toWav(wordAudioBuffer));

    const promptAudioBuffer = Buffer.from(
      promptAudio.url.substring(promptAudio.url.indexOf(',') + 1),
      'base64'
    );
    const promptAudioUri = 'data:audio/wav;base64,' + (await toWav(promptAudioBuffer));

    return {wordAudioUri, promptAudioUri, hindiPrompt: fullPrompt};
  }
);

async function toWav(
  pcmData: Buffer,
  channels = 1,
  rate = 24000,
  sampleWidth = 2
): Promise<string> {
  return new Promise((resolve, reject) => {
    const writer = new wav.Writer({
      channels,
      sampleRate: rate,
      bitDepth: sampleWidth * 8,
    });

    const bufs: any[] = [];
    writer.on('error', reject);
    writer.on('data', function (d) {
      bufs.push(d);
    });
    writer.on('end', function () {
      resolve(Buffer.concat(bufs).toString('base64'));
    });

    writer.write(pcmData);
    writer.end();
  });
}
