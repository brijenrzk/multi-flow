import { openai } from '@ai-sdk/openai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { streamText, UIMessage, convertToModelMessages } from 'ai';
import { openrouter } from '../../../../config';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(req: Request) {
    const { messages }: { messages: { role: string; content: string }[] } = await req.json();

    // Map into UIMessage shape
    const uiMessages: Omit<UIMessage, 'id'>[] = messages.map(msg => ({
        role: msg.role as 'user' | 'assistant' | 'system',
        parts: [
            {
                type: 'text',
                text: msg.content,
            },
        ],
    }));


    const result = streamText({
        model: openrouter.chat('mistralai/mistral-small-3.2-24b-instruct'),
        messages: convertToModelMessages(uiMessages),
    });


    return result.toUIMessageStreamResponse();
}

