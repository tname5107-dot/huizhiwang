import { useState, useRef, useEffect } from 'react';
import { useDiagnosisStore, useWizardStore } from '@/store/plannerStore';

const DIMENSION_TITLES: Record<string, string> = {
  D1: '🎯 我们来聊聊你的目标感',
  D2: '⏰ 我们来聊聊你的时间分配',
  D3: '📥 我们来聊聊你如何吸收知识',
  D4: '📤 我们来聊聊你如何运用知识',
  D5: '🔄 我们来聊聊你如何复盘迭代',
  D6: '💭 我们来聊聊你如何看待自己',
};

export function DiagnosisChat() {
  const { messages, sendAnswer, skipQuestion, diagnosisLoading, diagnosisReport, resetDiagnosis } = useDiagnosisStore();
  const setStep = useWizardStore(s => s.setStep);
  const [input, setInput] = useState('');
  const [sendError, setSendError] = useState('');
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  // Auto-advance to step 3 when diagnosis report is ready
  useEffect(() => {
    if (diagnosisReport) {
      setStep(3);
    }
  }, [diagnosisReport, setStep]);

  const handleSend = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || diagnosisLoading) return;
    setInput('');
    try {
      await sendAnswer(msg);
    } catch {
      setSendError('消息发送失败，请重试');
      setTimeout(() => setSendError(''), 5000);
    }
  };

  const handleReset = () => {
    if (confirm('确定要重新开始诊断吗？当前对话将丢失。')) {
      resetDiagnosis();
      setStep(1);
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">AI 诊断</h2>
        <button onClick={handleReset} className="text-xs text-muted-foreground hover:text-destructive">重新开始</button>
      </div>

      {/* Chat area */}
      <div className="border rounded-xl p-4 bg-muted/20 min-h-[350px] max-h-[500px] overflow-y-auto mb-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'ai' && (
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm flex-shrink-0">🤖</div>
            )}
            <div className={msg.role === 'ai' ? 'flex-1' : ''}>
              {msg.role === 'ai' && msg.stage && msg.stage !== 'done' && (
                <p className="text-xs text-muted-foreground mb-1 ml-1">
                  {DIMENSION_TITLES[msg.stage] || `我们来聊聊你的学习`}
                </p>
              )}
              <div className={`rounded-xl px-4 py-2.5 text-sm leading-relaxed inline-block ${
                msg.role === 'ai' ? 'bg-background border max-w-full' : 'bg-primary/10 border border-primary/20'
              }`}>
                {msg.content}
              </div>
              {/* Options */}
              {msg.role === 'ai' && msg.options && msg.options.length > 0 && i === messages.length - 1 && (
                <div className="mt-2 flex flex-col gap-1.5">
                  {msg.options.map((opt, j) => (
                    <button key={j} onClick={() => handleSend(opt)}
                      className="text-left px-3 py-2 border rounded-lg text-sm hover:bg-muted transition-colors">
                      <b>{String.fromCharCode(65 + j)}.</b> {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm flex-shrink-0">👤</div>
            )}
          </div>
        ))}
        {diagnosisLoading && (
          <div className="flex gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm">🤖</div>
            <div className="bg-background border rounded-xl px-4 py-2.5 text-sm text-muted-foreground animate-pulse">思考中...</div>
          </div>
        )}
        <div ref={chatEnd} />
      </div>

      {/* Input area */}
      <div className="flex gap-2">
        <input
          type="text" value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && handleSend()}
          placeholder="输入你的回答，或点击上方选项..."
          className="flex-1 border rounded-lg px-4 py-2.5 text-sm"
          disabled={diagnosisLoading}
        />
        <button onClick={() => handleSend()} disabled={diagnosisLoading || !input.trim()}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm disabled:opacity-50">
          发送
        </button>
      </div>
      {sendError && <p className="text-xs text-destructive mt-1">{sendError}</p>}
      <div className="text-right mt-1">
        <button onClick={skipQuestion} disabled={diagnosisLoading}
          className="text-xs text-muted-foreground hover:underline">
          跳过，让教练换个角度 →
        </button>
      </div>
    </div>
  );
}
