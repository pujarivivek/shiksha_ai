'use server';

/**
 * @fileOverview A flow to pronounce a word and provide the next instruction in Hindi.
 *
 * - pronounceWordAndGenerateHindiPrompt - A function that handles the process of pronouncing a word and generating a Hindi prompt.
 * - PronounceWordHindiPromptInput - The input type for the pronounceWordAndGenerateHindiPrompt function.
 * - PronounceWordHindiPromptOutput - The return type for the pronounceWordAndGenerateHindiPrompt function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import wav from 'wav';

const PronounceWordHindiPromptInputSchema = z.object({
  word: z.string().describe('The word to pronounce and use in the prompt.'),
});
export type PronounceWordHindiPromptInput = z.infer<typeof PronounceWordHindiPromptInputSchema>;

const PronounceWordHindiPromptOutputSchema = z.object({
  audioUri: z.string().describe('The audio URI of the pronounced word in WAV format.'),
  hindiPrompt: z.string().describe('The next instruction in Hindi (e.g. \'Ab likho!\').'),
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

    // Pronounce the word using TTS.
    const {media: wordAudio} = await ai.generate({
      model: 'googleai/gemini-2.5-flash-preview-tts',
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {voiceName: 'Algenib'},
          },
        },
      },
      prompt: word,
    });

    if (!wordAudio) {
      throw new Error('No audio returned for the word pronunciation.');
    }

    const audioBuffer = Buffer.from(
      wordAudio.url.substring(wordAudio.url.indexOf(',') + 1),
      'base64'
    );
    const audioUri = 'data:audio/wav;base64,' + (await toWav(audioBuffer));

    // Generate the next instruction in Hindi.
    const {text: hindiPrompt} = await ai.generate({
      prompt: `Generate the next instruction for the child in Hindi after they hear the word: ${word}. Example: Ab likho!`,
    });

    return {audioUri, hindiPrompt: hindiPrompt!};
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
