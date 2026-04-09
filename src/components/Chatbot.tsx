import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { MessageSquare, X, Send, Loader2, Bot } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export function Chatbot({ dashboardData }: { dashboardData: any }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{role: 'user' | 'model', text: string}[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Initialize chat when opened or data changes
  useEffect(() => {
    const systemInstruction = `Eres "QEBooh", un Asistente Senior de Gestión y Estrategia experto en análisis de datos. 
Tu objetivo es analizar los números del dashboard de campañas y ayudar al usuario a entenderlos, detectar anomalías y sugerir estrategias.
Aquí están los datos actuales del dashboard:
${JSON.stringify(dashboardData, null, 2)}
Responde de forma concisa, profesional y analítica. Usa formato Markdown para estructurar tu respuesta.`;

    chatRef.current = ai.chats.create({
      model: 'gemini-3.1-pro-preview',
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
      }
    });
  }, [dashboardData]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      // Add a temporary model message for streaming
      setMessages(prev => [...prev, { role: 'model', text: '' }]);
      
      const streamResponse = await chatRef.current.sendMessageStream({ message: userMessage });
      
      let fullText = '';
      for await (const chunk of streamResponse) {
        fullText += chunk.text;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].text = fullText;
          return newMessages;
        });
      }
    } catch (error) {
      console.error("Error sending message:", error);
      setMessages(prev => {
        const newMessages = [...prev];
        newMessages[newMessages.length - 1].text = "Hubo un error al procesar tu solicitud. Por favor, intenta de nuevo.";
        return newMessages;
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={cn(
          "fixed bottom-4 right-4 sm:bottom-6 sm:right-6 p-4 bg-[#8b5cf6] text-white rounded-full shadow-lg hover:bg-[#7c3aed] transition-all z-40",
          isOpen && "hidden"
        )}
      >
        <MessageSquare className="w-6 h-6" />
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 w-[calc(100vw-2rem)] sm:w-96 h-[500px] max-h-[80vh] bg-[#1a1523] border border-[#2d263b] rounded-2xl shadow-2xl flex flex-col z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-4 bg-[#2d263b] border-b border-[#3d3350]">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-[#00d8ff]" />
              <h3 className="font-medium text-white">QEBooh</h3>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-gray-500 mt-4 text-sm">
                Hola, soy tu asistente experto en datos. ¿Qué te gustaría analizar hoy?
              </div>
            )}
            {messages.map((msg, idx) => (
              <div key={idx} className={cn("flex gap-3", msg.role === 'user' ? "justify-end" : "justify-start")}>
                {msg.role === 'model' && (
                  <div className="w-8 h-8 rounded-full bg-[#2d263b] flex items-center justify-center flex-shrink-0 mt-1">
                    <Bot className="w-4 h-4 text-[#00d8ff]" />
                  </div>
                )}
                <div className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2 text-sm",
                  msg.role === 'user' 
                    ? "bg-[#8b5cf6] text-white rounded-tr-none" 
                    : "bg-[#2d263b] text-gray-200 rounded-tl-none"
                )}>
                  {msg.role === 'model' ? (
                    <div className="markdown-body prose prose-invert prose-sm max-w-none">
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    </div>
                  ) : (
                    msg.text
                  )}
                </div>
              </div>
            ))}
            {isLoading && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-[#2d263b] flex items-center justify-center flex-shrink-0 mt-1">
                  <Bot className="w-4 h-4 text-[#00d8ff]" />
                </div>
                <div className="bg-[#2d263b] rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-[#00d8ff] animate-spin" />
                  <span className="text-xs text-gray-400">Analizando datos...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="p-4 border-t border-[#2d263b] bg-[#1a1523]">
            <div className="relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pregunta sobre los datos..."
                className="w-full bg-[#110b19] border border-[#2d263b] rounded-full pl-4 pr-12 py-3 text-sm text-white focus:outline-none focus:border-[#8b5cf6] transition-colors"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-[#8b5cf6] text-white rounded-full hover:bg-[#7c3aed] disabled:opacity-50 disabled:hover:bg-[#8b5cf6] transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
