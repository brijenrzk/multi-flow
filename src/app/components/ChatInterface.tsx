import React from 'react';

interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    parts: Array<{ type: string; text: string }>;
}

interface ChatInterfaceProps {
    messages: ChatMessage[];
    status: 'ready' | 'streaming' | 'submitted' | 'error';
    modelName: string;
    modelColor: 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'indigo';
}

const colorClasses = {
    blue: {
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        title: 'text-blue-800',
        status: 'text-blue-600',
        message: 'text-blue-600',
        typing: 'text-blue-500'
    },
    purple: {
        bg: 'bg-purple-50',
        border: 'border-purple-200',
        title: 'text-purple-800',
        status: 'text-purple-600',
        message: 'text-purple-600',
        typing: 'text-purple-500'
    },
    green: {
        bg: 'bg-green-50',
        border: 'border-green-200',
        title: 'text-green-800',
        status: 'text-green-600',
        message: 'text-green-600',
        typing: 'text-green-500'
    },
    orange: {
        bg: 'bg-orange-50',
        border: 'border-orange-200',
        title: 'text-orange-800',
        status: 'text-orange-600',
        message: 'text-orange-600',
        typing: 'text-orange-500'
    },
    red: {
        bg: 'bg-red-50',
        border: 'border-red-200',
        title: 'text-red-800',
        status: 'text-red-600',
        message: 'text-red-600',
        typing: 'text-red-500'
    },
    indigo: {
        bg: 'bg-indigo-50',
        border: 'border-indigo-200',
        title: 'text-indigo-800',
        status: 'text-indigo-600',
        message: 'text-indigo-600',
        typing: 'text-indigo-500'
    }
};

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
    messages,
    status,
    modelName,
    modelColor
}) => {
    const colors = colorClasses[modelColor];

    return (
        <div className="flex flex-col h-full overflow-scroll">
            {/* Header */}
            <div className={`mb-4 p-3 ${colors.bg} rounded-lg flex-shrink-0`}>
                <h3 className={`font-bold ${colors.title}`}>{modelName}</h3>
                <div className={`text-sm ${colors.status}`}>
                    Status: {status}
                </div>
            </div>

            {/* Messages Container - Scrollable */}
            <div className={`flex-1 p-4 ${colors.border} border rounded-lg bg-white overflow-y-auto min-h-0`}>
                <div className="space-y-4">
                    {messages.map((message) => (
                        <div key={message.id} className="whitespace-pre-wrap">
                            <strong className={message.role === 'user' ? 'text-green-600' : colors.message}>
                                {message.role === 'user' ? 'User: ' : `${modelName}: `}
                            </strong>
                            {message.parts.map((part, i) => {
                                switch (part.type) {
                                    case 'text':
                                        return <div key={`${message.id}-${i}`}>{part.text}</div>;
                                    default:
                                        return null;
                                }
                            })}
                        </div>
                    ))}
                    {status === 'streaming' && (
                        <div className={`${colors.typing} italic`}>{modelName} is typing...</div>
                    )}
                </div>
            </div>
        </div>
    );
};