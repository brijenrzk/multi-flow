'use client';

import React, { useState, useCallback, useRef } from 'react';
import { ChatInterface } from './components/ChatInterface';


interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  parts: Array<{ type: string; text: string }>;
}

interface ChatModel {
  name: string;
  endpoint: string;
  color: 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'indigo';
  messages: ChatMessage[];
  status: 'ready' | 'streaming' | 'submitted' | 'error';
}

export default function ParallelChat(): React.ReactElement {
  const [input, setInput] = useState<string>('');
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  const [models, setModels] = useState<ChatModel[]>([
    {
      name: 'Qwen',
      endpoint: '/api/qwen',
      color: 'blue',
      messages: [],
      status: 'ready'
    },
    {
      name: 'Open AI',
      endpoint: '/api/openai',
      color: 'purple',
      messages: [],
      status: 'ready'
    },
    {
      name: 'Gemini',
      endpoint: '/api/gemini',
      color: 'green',
      messages: [],
      status: 'ready'
    },
  ]);

  const activeModels = models.slice(0, 3);

  const generateId = (): string => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  };

  const updateModelStatus = useCallback((modelName: string, status: ChatModel['status']) => {
    setModels(prev => prev.map(model =>
      model.name === modelName ? { ...model, status } : model
    ));
  }, []);

  const addMessage = useCallback((modelName: string, message: ChatMessage) => {
    setModels(prev => prev.map(model =>
      model.name === modelName
        ? { ...model, messages: [...model.messages, message] }
        : model
    ));
  }, []);

  const updateLastMessage = useCallback((modelName: string, text: string) => {
    setModels(prev => prev.map(model =>
      model.name === modelName
        ? {
          ...model,
          messages: model.messages.map((msg, index) =>
            index === model.messages.length - 1
              ? {
                ...msg,
                parts: [{ type: 'text', text }]
              }
              : msg
          )
        }
        : model
    ));
  }, []);

  const sendToModel = async (model: ChatModel, userMessage: string): Promise<void> => {
    const abortController = new AbortController();
    abortControllersRef.current.set(model.name, abortController);

    try {
      // Add user message immediately
      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        parts: [{ type: 'text', text: userMessage }]
      };
      addMessage(model.name, userMsg);

      // Update status to streaming
      updateModelStatus(model.name, 'streaming');

      // Create assistant message placeholder
      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        parts: [{ type: 'text', text: '' }]
      };
      addMessage(model.name, assistantMsg);

      // Get current messages for this model
      const currentMessages = models.find(m => m.name === model.name)?.messages || [];
      const allMessages = [...currentMessages, userMsg];

      // Send request
      const response = await fetch(model.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: allMessages.map(msg => ({
            role: msg.role,
            content: msg.parts[0]?.text || ''
          }))
        }),
        signal: abortController.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No reader available');

      const decoder = new TextDecoder();
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });

        // SSE messages are separated by double newlines
        const events = chunk.split("\n\n").filter(Boolean);

        for (const event of events) {
          if (!event.startsWith("data:")) continue;

          const payload = event.replace("data: ", "").trim();

          //Handle [DONE] (not JSON)
          if (payload === "[DONE]") {
            updateModelStatus(model.name, 'ready');
            return; // exit the loop early
          }

          try {
            const data = JSON.parse(payload);

            if (data.type === "text-delta") {
              accumulatedText += data.delta;
              updateLastMessage(model.name, accumulatedText);
            }
          } catch (err) {
            console.error("Failed to parse SSE:", err, payload);
          }
        }
      }

      updateModelStatus(model.name, 'ready');

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.log(`Request to ${model.name} was aborted`);
      } else {
        console.error(`Error with ${model.name}:`, error);
        updateModelStatus(model.name, 'error');
      }
    } finally {
      abortControllersRef.current.delete(model.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent | React.MouseEvent): Promise<void> => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input.trim();
    setInput('');

    // Send to all active models in true parallel
    const sendPromises = activeModels.map(model => sendToModel(model, userMessage));

    // Execute all requests simultaneously
    await Promise.allSettled(sendPromises);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
  };

  const stopAll = (): void => {
    abortControllersRef.current.forEach(controller => {
      controller.abort();
    });
    abortControllersRef.current.clear();
    setModels(prev => prev.map(model => ({ ...model, status: 'ready' })));
  };

  const isAnyModelStreaming = activeModels.some(model =>
    model.status === 'streaming'
  );

  const getGridCols = (): string => {
    const count = activeModels.length;
    if (count === 1) return 'grid-cols-1';
    if (count === 2) return 'grid-cols-1 lg:grid-cols-2';
    if (count === 3) return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';
    return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Main Content - Scrollable */}
      <div className="flex-1 overflow-hidden p-6">
        <div className={`grid ${getGridCols()} gap-6 h-full`}>
          {activeModels.map((model) => (
            <ChatInterface
              key={model.name}
              messages={model.messages}
              status={model.status}
              modelName={model.name}
              modelColor={model.color}
            />
          ))}
        </div>
      </div>

      {/* Fixed Input Section */}
      <div className="flex-shrink-0 bg-white border-t border-gray-200 p-4 shadow-lg">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-3">
            <input
              type="text"
              className="flex-1 p-3 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
              value={input}
              placeholder={`Send to ${activeModels.map(m => m.name).join(', ')} simultaneously...`}
              onChange={(e) => setInput(e.currentTarget.value)}
              onKeyPress={handleKeyPress}
              disabled={isAnyModelStreaming}
            />
            <button
              onClick={handleSubmit}
              disabled={isAnyModelStreaming || !input.trim()}
              className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg hover:from-blue-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
            >
              Send to All
            </button>
            {isAnyModelStreaming && (
              <button
                onClick={stopAll}
                className="px-4 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium transition-colors"
              >
                Stop All
              </button>
            )}
          </div>

          {/* Status indicator */}
          {isAnyModelStreaming && (
            <div className="mt-2 text-sm text-orange-600 text-center">
              ⚡ Sending to all models simultaneously... ({
                activeModels
                  .filter(m => m.status === 'streaming')
                  .map(m => m.name)
                  .join(', ')
              })
            </div>
          )}
        </div>
      </div>
    </div>
  );
}