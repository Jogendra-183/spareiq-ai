import React, { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Sparkles, X, Send, Bot, User, Database, Maximize2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { aiApi } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

const QUICK_PROMPTS = [
  'Which spare parts have critical stock levels right now?',
  'Which machines have the highest operational risk?',
  'Show delayed suppliers and affected critical spare parts.',
  'How much capital is blocked in overstock or dead stock?',
]

export default function AICopilotDrawer({ open, onClose }) {
  const [messages, setMessages] = useState([])
  const [sessionKey, setSessionKey] = useState(null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [ollamaInfo, setOllamaInfo] = useState(null)
  const bottomRef = useRef(null)
  const navigate = useNavigate()
  const reduced = useReducedMotion()

  useEffect(() => {
    if (open) {
      aiApi.models().then(setOllamaInfo).catch(() => {})
    }
  }, [open])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim()
    if (!text || sending) return
    setMessages((prev) => [...prev, { id: Date.now(), sender: 'USER', content: text }])
    if (!textOverride) setInput('')
    setSending(true)
    try {
      const res = await aiApi.chat({ sessionKey, message: text })
      setSessionKey(res.sessionKey)
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'ASSISTANT',
          content: res.reply,
          topics: res.retrievedTopics || [],
          modelUsed: res.modelUsed,
        },
      ])
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to query Ollama Copilot')
    } finally {
      setSending(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="AI Copilot">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.div
            initial={reduced ? { opacity: 0 } : { x: '100%' }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg h-full bg-card border-l border-border shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border bg-gradient-to-r from-[#2563EB]/10 via-indigo-500/10 to-purple-500/10">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-md">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    SpareIQ AI Copilot
                    <Badge status={ollamaInfo?.reachable ? 'HEALTHY' : 'WARNING'}>
                      {ollamaInfo?.reachable ? ollamaInfo.model : 'Offline'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">PostgreSQL-grounded local Ollama RAG</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    onClose()
                    navigate('/chat')
                  }}
                  title="Open Full AI Chat Workspace"
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  onClick={onClose}
                  aria-label="Close AI Copilot"
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="space-y-4 py-4">
                  <div className="text-xs text-muted-foreground leading-relaxed rounded-xl bg-muted/50 p-3.5 border border-border">
                    Ask any question about spare parts stockouts, machine risk scores, overstock capital, or supplier delays. All responses are grounded in live PostgreSQL data.
                  </div>
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Suggested Questions</div>
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        onClick={() => sendMessage(q)}
                        className="w-full text-left rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-xs hover:border-[#2563EB]/50 hover:bg-[#2563EB]/5 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`flex gap-2.5 ${m.sender === 'USER' ? 'justify-end' : 'justify-start'}`}>
                    {m.sender !== 'USER' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white mt-0.5">
                        <Bot className="h-3.5 w-3.5" />
                      </div>
                    )}
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.sender === 'USER' ? 'bg-[#2563EB] text-white' : 'bg-muted/70 border border-border text-foreground'
                      }`}
                    >
                      {m.sender === 'USER' ? (
                        <p>{m.content}</p>
                      ) : (
                        <>
                          <div className="prose prose-sm dark:prose-invert max-w-none prose-table:border-collapse prose-th:border prose-th:border-border prose-th:p-1.5 prose-td:border prose-td:border-border prose-td:p-1.5 text-xs">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                          </div>
                          {m.topics?.length > 0 && (
                            <div className="mt-2 pt-1.5 border-t border-border/60 text-[10px] text-muted-foreground flex items-center gap-1">
                              <Database className="h-3 w-3 text-[#0D9488]" /> Sources: {m.topics.join(', ')}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                    {m.sender === 'USER' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-white mt-0.5">
                        <User className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground px-2">
                  <span className="inline-flex gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce" />
                    <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce [animation-delay:150ms]" />
                    <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce [animation-delay:300ms]" />
                  </span>
                  Querying PostgreSQL &amp; Ollama...
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                sendMessage()
              }}
              className="p-3.5 border-t border-border flex items-center gap-2"
            >
              <Input
                placeholder="Ask AI Copilot..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
              />
              <Button type="submit" size="sm" disabled={sending || !input.trim()}>
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
