import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { toast } from 'sonner'
import { Lightbulb, Send, Cpu, Database } from 'lucide-react'
import { mlApi } from '@/services/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

const ML_QUESTIONS = [
  'Which spare parts are likely to run out of stock next month based on the trained ML predictions?',
  'Summarize the active ML model performance metrics and explain what drives spare part demand.',
  'Which machines require priority maintenance and which critical spare parts are at risk?',
  'Explain the overstock clusters and supplier delivery risks detected in the dataset.',
]

export default function MlInsightsPage() {
  const [question, setQuestion] = useState(ML_QUESTIONS[0])
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  const askOllama = async (qOverride) => {
    const q = (qOverride ?? question).trim()
    if (!q) return
    setLoading(true)
    try {
      const res = await mlApi.explainInsights(q)
      setResult(res)
      if (!res.ollamaAvailable) {
        toast.warning('Ollama is currently offline — verify Settings')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate ML explanation')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#2563EB]/10 p-2.5 text-[#2563EB]">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">ML Insights (Ollama Natural-Language Explanation Layer)</CardTitle>
              <CardDescription>
                ML models learn patterns &amp; compute numeric predictions; Ollama strictly explains those verified PostgreSQL ML predictions without inventing numbers.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ML_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuestion(q)
                  askOllama(q)
                }}
                className="text-left rounded-xl border border-border bg-background/70 p-3 text-xs hover:border-[#2563EB]/50 hover:bg-[#2563EB]/5 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              askOllama()
            }}
            className="flex gap-2"
          >
            <Input
              placeholder="Ask Ollama to explain trained ML predictions..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Button type="submit" disabled={loading}>
              <Send className="h-4 w-4" /> {loading ? 'Explaining...' : 'Explain ML Results'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div className="flex items-center gap-2 text-xs">
              <Database className="h-4 w-4 text-[#0D9488]" />
              <span>Grounded in <strong>{result.predictionsAnalyzed}</strong> PostgreSQL ML predictions</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge status={result.ollamaAvailable ? 'HEALTHY' : 'WARNING'}>
                <Cpu className="h-3 w-3" /> {result.modelUsed}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm dark:prose-invert max-w-none prose-table:border-collapse prose-th:border prose-th:border-border prose-th:p-2 prose-th:bg-muted prose-td:border prose-td:border-border prose-td:p-2 text-xs">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.explanation}</ReactMarkdown>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
