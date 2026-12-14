import React, { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { motion, useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import {
  Send, Plus, Trash2, Bot, User, Sparkles, AlertTriangle, Cpu, MessageSquare, Database
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { aiApi } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

const SUGGESTED_QUESTIONS = [
  { group: 'Inventory', q: 'Which spare parts have critical stock levels and what is the total inventory value?' },
  { group: 'Shortages', q: 'Why is the hydraulic pump (SP0003) considered high risk and which critical components need immediate reordering?' },
  { group: 'Overstock', q: 'Which spare parts are overstocked or dead stock, and how much money is blocked in excess inventory?' },
  { group: 'Maintenance', q: 'Which machines have the highest operational risk and downtime, and which spare parts are required for upcoming maintenance?' },
  { group: 'Suppliers', q: 'Which suppliers have the longest lead times or delayed deliveries, and which critical parts depend on them?' },
  { group: 'Executive BI', q: 'Give me a complete manufacturing health report with the 5 biggest operational risks and actions the maintenance manager should take today.' },
]

export default function AiChatAssistantPage() {
  const [sessions, setSessions] = useState([])
  const [activeSessionKey, setActiveSessionKey] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [streamingMsgId, setStreamingMsgId] = useState(null)
  const [streamedText, setStreamedText] = useState('')
  const [ollamaInfo, setOllamaInfo] = useState(null)
  const [selectedModel, setSelectedModel] = useState('')
  const [lastChart, setLastChart] = useState(null)
  const bottomRef = useRef(null)
  const reduced = useReducedMotion()

  const loadHistoryAndModels = async () => {
    try {
      const [hist, mod] = await Promise.all([aiApi.history(), aiApi.models()])
      setSessions(hist || [])
      setOllamaInfo(mod)
      setSelectedModel(mod?.model || '')
      if (hist?.length && !activeSessionKey) {
        setActiveSessionKey(hist[0].sessionKey)
        setMessages(hist[0].messages || [])
      }
    } catch {
      toast.error('Failed to load AI assistant history')
    }
  }

  useEffect(() => {
    loadHistoryAndModels()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending, streamedText])

  // Progressive visual reveal for newly received verified assistant replies
  useEffect(() => {
    if (!streamingMsgId) return
    const target = messages.find((m) => m.id === streamingMsgId)
    if (!target) return
    const full = target.content || ''
    if (reduced || full.length === 0) {
      setStreamedText(full)
      setStreamingMsgId(null)
      return
    }
    let idx = 0
    const step = Math.max(8, Math.ceil(full.length / 45))
    const timer = setInterval(() => {
      idx += step
      if (idx >= full.length) {
        setStreamedText(full)
        setStreamingMsgId(null)
        clearInterval(timer)
      } else {
        setStreamedText(full.slice(0, idx))
      }
    }, 18)
    return () => clearInterval(timer)
  }, [streamingMsgId, messages, reduced])

  const startNewChat = () => {
    setActiveSessionKey(null)
    setMessages([])
    setLastChart(null)
    setStreamingMsgId(null)
  }

  const selectSession = (s) => {
    setActiveSessionKey(s.sessionKey)
    setMessages(s.messages || [])
    setLastChart(null)
    setStreamingMsgId(null)
  }

  const clearAll = async () => {
    if (!window.confirm('Clear all conversation history?')) return
    try {
      await aiApi.clearHistory()
      setSessions([])
      startNewChat()
      toast.success('Conversation history cleared')
    } catch {
      toast.error('Failed to clear history')
    }
  }

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim()
    if (!text || sending) return

    const optimisticUser = {
      id: Date.now(),
      sender: 'USER',
      content: text,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, optimisticUser])
    if (!textOverride) setInput('')
    setSending(true)

    try {
      const res = await aiApi.chat({
        sessionKey: activeSessionKey,
        message: text,
        modelOverride: selectedModel || undefined,
      })

      setActiveSessionKey(res.sessionKey)
      setLastChart(res.chartData || null)
      const newId = Date.now() + 1
      const assistantMsg = {
        id: newId,
        sender: 'ASSISTANT',
        content: res.reply,
        modelUsed: res.modelUsed,
        retrievedTopics: res.retrievedTopics || [],
        contextSummary: res.retrievedTopics?.length ? `Source records: ${res.retrievedTopics.join(', ')}` : null,
        createdAt: res.createdAt,
        ollamaAvailable: res.ollamaAvailable,
      }
      setMessages((prev) => [...prev, assistantMsg])
      setStreamedText('')
      setStreamingMsgId(newId)
      const updatedHist = await aiApi.history()
      setSessions(updatedHist || [])
      if (!res.ollamaAvailable) {
        toast.warning('Ollama appears offline — see assistant message for details')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI chat request failed')
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 2,
          sender: 'ASSISTANT',
          content: '**Error:** Unable to complete request. Check backend & Ollama connectivity.',
        },
      ])
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[600px] lg:h-[calc(100vh-8.5rem)]">
      {/* Conversation History Rail */}
      <Card className="lg:col-span-3 flex flex-col overflow-hidden max-h-60 lg:max-h-none">
        <div className="p-3.5 border-b border-border flex items-center justify-between gap-2">
          <Button size="sm" className="flex-1" onClick={startNewChat}>
            <Plus className="h-3.5 w-3.5" /> New Chat
          </Button>
          <Button size="sm" variant="outline" onClick={clearAll} title="Clear Conversations" aria-label="Clear Conversations">
            <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {sessions.length === 0 ? (
            <div className="text-center py-8 px-3 text-xs text-muted-foreground">
              No saved conversations yet. Ask a manufacturing question to start.
            </div>
          ) : (
            sessions.map((s) => (
              <button
                key={s.sessionKey}
                onClick={() => selectSession(s)}
                className={`w-full text-left rounded-xl p-2.5 text-xs transition-colors flex items-start gap-2 ${
                  activeSessionKey === s.sessionKey
                    ? 'bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400 border border-[#2563EB]/30'
                    : 'hover:bg-muted text-foreground'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium leading-snug line-clamp-2">{s.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{s.messages?.length || 0} messages</div>
                </div>
              </button>
            ))
          )}
        </div>
      </Card>

      {/* Main Chat Panel */}
      <Card className="lg:col-span-9 flex flex-col overflow-hidden min-h-[540px]">
        <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold flex flex-wrap items-center gap-2">
                SpareIQ Ollama RAG Assistant
                <Badge status={ollamaInfo?.reachable ? 'HEALTHY' : 'WARNING'}>
                  {ollamaInfo?.reachable ? 'Live Connected' : 'Offline'}
                </Badge>
              </div>
              <div className="text-xs text-muted-foreground">
                Grounded strictly in PostgreSQL inventory, maintenance, forecast &amp; supplier records
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
            <Select className="h-8 text-xs" value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} aria-label="Select Ollama model">
              {ollamaInfo?.availableModels?.length ? (
                ollamaInfo.availableModels.map((m) => <option key={m} value={m}>{m}</option>)
              ) : (
                <option value={selectedModel || 'llama3.2:3b'}>{selectedModel || 'llama3.2:3b'}</option>
              )}
            </Select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="max-w-3xl mx-auto py-4 space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB]/10 text-[#2563EB]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold">Ask SpareIQ AI About Your Plant Dataset</h2>
                <p className="text-xs text-muted-foreground max-w-lg mx-auto leading-relaxed">
                  Questions retrieve live PostgreSQL records before prompting your local Ollama LLM. Quantities, prices, and machine risks are never invented.
                </p>
              </div>

              {!ollamaInfo?.reachable && (
                <div className="rounded-xl border border-[#D97706]/30 bg-[#D97706]/10 p-3.5 text-xs flex items-center gap-2.5 text-[#D97706] dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Ollama is not currently reachable at {ollamaInfo?.baseUrl}. Start Ollama (`ollama serve`) or verify Settings.</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SUGGESTED_QUESTIONS.map((item) => (
                  <button
                    key={item.group}
                    onClick={() => sendMessage(item.q)}
                    className="text-left rounded-2xl border border-border bg-background/70 p-4 hover:border-[#2563EB]/50 hover:bg-[#2563EB]/5 transition-all group"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-1">{item.group}</div>
                    <div className="text-xs text-foreground leading-relaxed">{item.q}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((m) => {
                const isStreamingThis = m.id === streamingMsgId
                const displayContent = isStreamingThis ? streamedText : m.content
                return (
                  <motion.div
                    key={m.id}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex gap-3 ${m.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
                  >
                    {m.sender !== 'USER' && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white mt-0.5">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                        m.sender === 'USER'
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-muted/70 border border-border text-foreground'
                      }`}
                    >
                      {m.sender === 'USER' ? (
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      ) : (
                        <div className="prose prose-sm dark:prose-invert max-w-none prose-table:border-collapse prose-th:border prose-th:border-border prose-th:p-2 prose-th:bg-muted prose-td:border prose-td:border-border prose-td:p-2 text-xs">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayContent}</ReactMarkdown>
                        </div>
                      )}
                      {m.contextSummary && (
                        <div className="mt-2.5 pt-2 border-t border-border/60 text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <Database className="h-3 w-3 text-[#0D9488]" />
                            {m.contextSummary}
                          </span>
                          {m.modelUsed && <span className="font-mono">{m.modelUsed}</span>}
                        </div>
                      )}
                    </div>
                    {m.sender === 'USER' && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B1426] text-white mt-0.5">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                  </motion.div>
                )
              })}

              {lastChart?.data?.length > 0 && (
                <div className="rounded-2xl border border-border bg-background/70 p-4">
                  <div className="text-xs font-semibold mb-2">{lastChart.title}</div>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={lastChart.data}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="available" name="Available" fill="#2563EB" radius={[4, 4, 0, 0]} animationDuration={700} />
                        <Bar dataKey="reorderPoint" name="Reorder Point" fill="#D97706" radius={[4, 4, 0, 0]} animationDuration={700} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {sending && (
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3 text-xs text-muted-foreground flex items-center gap-2.5">
                    <span className="inline-flex gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce" />
                      <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce [animation-delay:150ms]" />
                      <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce [animation-delay:300ms]" />
                    </span>
                    Retrieving PostgreSQL analytics &amp; querying local Ollama LLM...
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage()
          }}
          className="p-3.5 border-t border-border bg-card flex items-center gap-2.5"
        >
          <Input
            placeholder="Ask about stockouts, hydraulic pumps, overstock savings, machine risks, or supplier delays..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            <Send className="h-4 w-4" /> Send
          </Button>
        </form>
      </Card>
    </div>
  )
}
