import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useGetConnectionStatus, useRunQuery, QueryResponse } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar } from "@/components/ui/avatar";
import { Send, Bot, User, Sparkles, TerminalSquare } from "lucide-react";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  data?: QueryResponse;
  loading?: boolean;
};

export default function Assistant() {
  const [, setLocation] = useLocation();
  const { data: status, isLoading: statusLoading } = useGetConnectionStatus();
  const { toast } = useToast();
  const runQueryMutation = useRunQuery();
  
  const isConnected = !!status?.connected;
  
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hello! I'm your AI data assistant. Ask me anything about your database, and I'll analyze it, write the SQL, and generate charts for you.",
    }
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!statusLoading && !isConnected) {
      setLocation("/");
    }
  }, [status, statusLoading, setLocation]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  if (statusLoading || !isConnected) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || runQueryMutation.isPending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
    };

    const loadingId = Date.now().toString() + "-loading";
    const loadingMessage: Message = {
      id: loadingId,
      role: "assistant",
      content: "Analyzing your data...",
      loading: true,
    };

    setMessages((prev) => [...prev, userMessage, loadingMessage]);
    setInput("");

    runQueryMutation.mutate(
      { data: { question: userMessage.content, context: null } },
      {
        onSuccess: (data) => {
          setMessages((prev) => 
            prev.map(m => m.id === loadingId ? {
              id: Date.now().toString(),
              role: "assistant",
              content: data.insight || "Here's what I found.",
              data: data,
            } : m)
          );
        },
        onError: (error: any) => {
          setMessages((prev) => 
            prev.map(m => m.id === loadingId ? {
              id: Date.now().toString(),
              role: "assistant",
              content: "Sorry, I encountered an error running that analysis.",
            } : m)
          );
          toast({
            title: "Analysis Failed",
            description: error?.error || "An error occurred",
            variant: "destructive",
          });
        }
      }
    );
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      <div className="border-b px-6 py-4 bg-card shrink-0 shadow-sm z-10">
        <h1 className="font-bold text-2xl tracking-tight flex items-center">
          <Sparkles className="w-5 h-5 mr-2 text-primary" />
          AI Analytics Assistant
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Natural language queries transformed into SQL, insights, and charts.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-8" ref={scrollRef}>
        <div className="max-w-4xl mx-auto space-y-6 pb-4">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <Avatar className={`w-10 h-10 shrink-0 flex items-center justify-center rounded-xl ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground border border-border"}`}>
                {msg.role === "user" ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </Avatar>
              
              <div className={`flex flex-col max-w-[85%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                <div className={`p-4 rounded-2xl ${
                  msg.role === "user" 
                    ? "bg-primary text-primary-foreground rounded-tr-sm" 
                    : "bg-card border shadow-sm rounded-tl-sm text-foreground leading-relaxed"
                }`}>
                  {msg.loading ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Sparkles className="w-4 h-4 animate-pulse text-primary" />
                      {msg.content}
                    </div>
                  ) : (
                    msg.content
                  )}
                </div>

                {msg.data?.sql && (
                  <div className="mt-2 w-full bg-muted/50 border rounded-lg overflow-hidden text-xs font-mono">
                    <div className="px-3 py-1.5 bg-muted/80 border-b flex items-center text-muted-foreground font-sans font-medium text-[11px] uppercase tracking-wider">
                      <TerminalSquare className="w-3.5 h-3.5 mr-1.5" /> Generated SQL
                    </div>
                    <div className="p-3 text-muted-foreground overflow-x-auto whitespace-pre-wrap">
                      {msg.data.sql}
                    </div>
                  </div>
                )}

                {msg.data?.chart && (
                  <div className="mt-4 w-full">
                    <ChartCard chart={msg.data.chart} loading={false} />
                  </div>
                )}
                
                {msg.data?.error && (
                  <div className="mt-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 p-3 rounded-md border border-red-200 dark:border-red-900 w-full">
                    Error: {msg.data.error}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="shrink-0 p-4 border-t bg-card/50 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} className="relative">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g., Show me revenue by month for the last year..."
              className="pr-14 py-6 text-base rounded-full shadow-sm bg-background border-border/60 focus-visible:ring-primary/20"
              disabled={runQueryMutation.isPending}
            />
            <Button 
              type="submit" 
              size="icon" 
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full w-10 h-10 shadow-sm"
              disabled={!input.trim() || runQueryMutation.isPending}
            >
              {runQueryMutation.isPending ? (
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
              ) : (
                <Send className="w-4 h-4 ml-0.5" />
              )}
            </Button>
          </form>
          <div className="flex gap-2 mt-3 justify-center text-xs text-muted-foreground font-medium">
            <span>Try: "Count users by country"</span>
            <span className="text-border">•</span>
            <span>"What's our top selling product?"</span>
          </div>
        </div>
      </div>
    </div>
  );
}