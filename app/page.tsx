'use client'

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments, validateFile, SUPPORTED_FILE_TYPES } from '@/lib/ragKnowledgeBase'
import type { RAGDocument } from '@/lib/ragKnowledgeBase'
import { FiSend, FiMenu, FiX, FiSearch, FiUpload, FiTrash2, FiMessageSquare, FiClock, FiChevronDown, FiPlus } from 'react-icons/fi'
import { LuHotel, LuUtensils, LuSparkles, LuBedDouble, LuDumbbell, LuAlertCircle, LuInfo, LuBookOpen, LuFileText, LuCheck, LuLoader2, LuChevronRight } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'

const AGENT_ID = '69943b895dca99aa68ba4907'
const RAG_ID = '69943b70869797813b0a0303'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  category?: string
  suggestions?: string[]
  timestamp: Date
}

interface ConversationThread {
  id: string
  title: string
  messages: ChatMessage[]
  lastActivity: Date
  status: 'active' | 'resolved'
}

const SAMPLE_THREADS: ConversationThread[] = [
  {
    id: 'sample-1',
    title: 'Room Service Inquiry',
    messages: [
      {
        id: 's1-1',
        role: 'user',
        content: 'Can I order room service for dinner tonight?',
        timestamp: new Date(Date.now() - 3600000),
      },
      {
        id: 's1-2',
        role: 'assistant',
        content: 'Absolutely! Our room service is available from 6:00 AM to midnight. Tonight we have a special Chef\'s Selection featuring pan-seared salmon with seasonal vegetables and a truffle risotto. You can also choose from our full dinner menu which includes steaks, pasta, salads, and more. Would you like me to share the complete menu or help you place an order?',
        category: 'SERVICE_REQUEST',
        suggestions: ['View Full Menu', 'Chef\'s Selection Details', 'Dietary Restrictions', 'Place an Order'],
        timestamp: new Date(Date.now() - 3500000),
      },
    ],
    lastActivity: new Date(Date.now() - 3500000),
    status: 'active',
  },
  {
    id: 'sample-2',
    title: 'Spa Booking',
    messages: [
      {
        id: 's2-1',
        role: 'user',
        content: 'What spa treatments do you offer?',
        timestamp: new Date(Date.now() - 7200000),
      },
      {
        id: 's2-2',
        role: 'assistant',
        content: 'Our award-winning spa offers a comprehensive range of treatments designed for total relaxation and rejuvenation:\n\n**Signature Treatments:**\n- Grand Hotel Signature Massage (90 min) - $180\n- Hot Stone Therapy (75 min) - $160\n- Deep Tissue Recovery (60 min) - $140\n\n**Facial Treatments:**\n- Luxury Gold Facial (60 min) - $150\n- Hydrating Rose Facial (45 min) - $120\n\n**Wellness Packages:**\n- Full Day Retreat (includes massage, facial, lunch) - $350\n- Couples Escape (2 treatments each) - $500\n\nWould you like to book a treatment or learn more about any of these options?',
        category: 'RECOMMENDATION',
        suggestions: ['Book Signature Massage', 'Full Day Retreat', 'Couples Escape', 'Available Times Today'],
        timestamp: new Date(Date.now() - 7100000),
      },
    ],
    lastActivity: new Date(Date.now() - 7100000),
    status: 'active',
  },
  {
    id: 'sample-3',
    title: 'Local Restaurant Guide',
    messages: [
      {
        id: 's3-1',
        role: 'user',
        content: 'Recommend some local restaurants for a special dinner',
        timestamp: new Date(Date.now() - 86400000),
      },
      {
        id: 's3-2',
        role: 'assistant',
        content: 'Here are some excellent dining options near the hotel for a special evening:\n\n**Fine Dining:**\n- **Le Jardin** (0.3 mi) - French cuisine with a Michelin star, reservations recommended\n- **Omakase Sushi** (0.5 mi) - Authentic Japanese, intimate 12-seat counter\n\n**Contemporary:**\n- **The Firehouse** (0.2 mi) - New American in a restored firehouse, great cocktails\n- **Terracotta** (0.4 mi) - Mediterranean farm-to-table, beautiful patio\n\n**Romantic:**\n- **Candlelight Cellar** (0.6 mi) - Wine bar with small plates, underground setting\n\nI can arrange a reservation at any of these, including complimentary hotel car service within 1 mile. Which sounds appealing?',
        category: 'RECOMMENDATION',
        suggestions: ['Reserve Le Jardin', 'Reserve The Firehouse', 'More Options', 'Arrange Car Service'],
        timestamp: new Date(Date.now() - 86300000),
      },
    ],
    lastActivity: new Date(Date.now() - 86300000),
    status: 'resolved',
  },
]

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-medium text-sm mt-3 mb-1 tracking-wide">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-medium text-base mt-3 mb-1 tracking-wide">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-medium text-lg mt-4 mb-2 font-serif tracking-wider">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed tracking-wide">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed tracking-wide">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed tracking-wide">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-medium">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function formatTime(date: Date): string {
  try {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return ''
  }
}

function formatDate(date: Date): string {
  try {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffHours = diffMs / (1000 * 60 * 60)
    if (diffHours < 1) return 'Just now'
    if (diffHours < 24) return `${Math.floor(diffHours)}h ago`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays === 1) return 'Yesterday'
    return `${diffDays}d ago`
  } catch {
    return ''
  }
}

function getCategoryColor(category: string): string {
  switch (category?.toUpperCase()) {
    case 'INQUIRY':
      return 'bg-blue-50 text-blue-700 border-blue-200'
    case 'SERVICE_REQUEST':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'RECOMMENDATION':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'BOOKING':
      return 'bg-purple-50 text-purple-700 border-purple-200'
    case 'COMPLAINT':
      return 'bg-red-50 text-red-700 border-red-200'
    default:
      return 'bg-secondary text-secondary-foreground border-border'
  }
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-6 py-4">
      <div className="w-8 h-8 bg-primary flex items-center justify-center flex-shrink-0">
        <LuHotel className="w-4 h-4 text-primary-foreground" />
      </div>
      <div className="bg-card border border-border px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function QuickActionCard({ icon, label, description, onClick }: {
  icon: React.ReactNode
  label: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="border border-border bg-card p-6 text-left hover:bg-secondary transition-all duration-200 cursor-pointer group"
    >
      <div className="text-primary mb-3 group-hover:scale-110 transition-transform duration-200">{icon}</div>
      <h3 className="font-serif text-sm tracking-wider font-light uppercase mb-1">{label}</h3>
      <p className="text-xs text-muted-foreground tracking-wide leading-relaxed">{description}</p>
    </button>
  )
}

function KnowledgeBasePanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [documents, setDocuments] = useState<RAGDocument[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchDocs = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await getDocuments(RAG_ID)
    if (result.success && Array.isArray(result.documents)) {
      setDocuments(result.documents)
    } else {
      setError(result.error ?? 'Failed to load documents')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (isOpen) {
      fetchDocs()
    }
  }, [isOpen, fetchDocs])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const validation = validateFile(file)
    if (!validation.valid) {
      setError(validation.error ?? 'Invalid file type')
      return
    }

    setUploading(true)
    setError(null)
    setSuccessMsg(null)

    const result = await uploadAndTrainDocument(RAG_ID, file)
    if (result.success) {
      setSuccessMsg(`"${file.name}" uploaded and training started`)
      await fetchDocs()
    } else {
      setError(result.error ?? 'Upload failed')
    }
    setUploading(false)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDelete = async (fileName: string) => {
    setError(null)
    setSuccessMsg(null)
    const result = await deleteDocuments(RAG_ID, [fileName])
    if (result.success) {
      setSuccessMsg(`"${fileName}" removed`)
      setDocuments(prev => prev.filter(d => d.fileName !== fileName))
    } else {
      setError(result.error ?? 'Delete failed')
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/20" onClick={onClose} />
      <div className="relative w-full max-w-md bg-card border-l border-border flex flex-col h-full">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="font-serif text-lg tracking-wider font-light uppercase">Knowledge Base</h2>
          <button onClick={onClose} className="p-2 hover:bg-secondary transition-colors">
            <FiX className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 border-b border-border">
          <p className="text-xs tracking-widest uppercase text-muted-foreground mb-4">Upload Document</p>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-border p-8 cursor-pointer hover:bg-secondary transition-colors">
            {uploading ? (
              <LuLoader2 className="w-8 h-8 text-muted-foreground animate-spin mb-2" />
            ) : (
              <FiUpload className="w-8 h-8 text-muted-foreground mb-2" />
            )}
            <span className="text-sm text-muted-foreground tracking-wide">
              {uploading ? 'Uploading...' : 'Click to upload PDF, DOCX, or TXT'}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.docx,.txt"
              onChange={handleUpload}
              disabled={uploading}
            />
          </label>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm tracking-wide">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm tracking-wide flex items-center gap-2">
            <LuCheck className="w-4 h-4 flex-shrink-0" />
            {successMsg}
          </div>
        )}

        <div className="flex-1 overflow-hidden">
          <div className="p-6 pb-2">
            <p className="text-xs tracking-widest uppercase text-muted-foreground">
              Documents {documents.length > 0 ? `(${documents.length})` : ''}
            </p>
          </div>
          <ScrollArea className="h-[calc(100%-3rem)] px-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <LuLoader2 className="w-6 h-6 text-muted-foreground animate-spin" />
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-12">
                <LuFileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground tracking-wide">No documents uploaded yet</p>
              </div>
            ) : (
              <div className="space-y-2 pb-6">
                {documents.map((doc, idx) => (
                  <div
                    key={doc.id ?? doc.fileName ?? idx}
                    className="flex items-center justify-between p-3 border border-border bg-background group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <LuFileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm tracking-wide truncate">{doc.fileName}</p>
                        <p className="text-xs text-muted-foreground tracking-wider uppercase">
                          {doc.fileType ?? 'file'}{doc.status ? ` \u00B7 ${doc.status}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(doc.fileName)}
                      className="p-1.5 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      </div>
    </div>
  )
}

export default function Page() {
  const [threads, setThreads] = useState<ConversationThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showKBPanel, setShowKBPanel] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  const [userId] = useState(() => {
    return 'guest_' + Math.random().toString(36).substring(2, 10)
  })
  const [sessionId] = useState(() => {
    return 'session_' + Date.now().toString()
  })

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const agentActivity = useLyzrAgentEvents(sessionId)

  const activeThread = useMemo(() => {
    return threads.find(t => t.id === activeThreadId) ?? null
  }, [threads, activeThreadId])

  const filteredThreads = useMemo(() => {
    if (!searchQuery.trim()) return threads
    const q = searchQuery.toLowerCase()
    return threads.filter(t =>
      t.title.toLowerCase().includes(q) ||
      t.messages.some(m => m.content.toLowerCase().includes(q))
    )
  }, [threads, searchQuery])

  const lastSuggestions = useMemo(() => {
    if (!activeThread) return []
    const msgs = activeThread.messages
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'assistant' && Array.isArray(msgs[i].suggestions) && (msgs[i].suggestions?.length ?? 0) > 0) {
        return msgs[i].suggestions ?? []
      }
    }
    return []
  }, [activeThread])

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [activeThread?.messages?.length, isLoading])

  useEffect(() => {
    if (sampleDataOn && threads.length === 0) {
      setThreads(SAMPLE_THREADS)
      setActiveThreadId(SAMPLE_THREADS[0].id)
    } else if (!sampleDataOn) {
      const hasSampleOnly = threads.every(t => t.id.startsWith('sample-'))
      if (hasSampleOnly) {
        setThreads([])
        setActiveThreadId(null)
      }
    }
  }, [sampleDataOn])

  const createNewThread = useCallback(() => {
    const newThread: ConversationThread = {
      id: 'thread_' + Date.now().toString(),
      title: 'New Conversation',
      messages: [],
      lastActivity: new Date(),
      status: 'active',
    }
    setThreads(prev => [newThread, ...prev])
    setActiveThreadId(newThread.id)
    setSidebarOpen(false)
    setInputValue('')
    setTimeout(() => inputRef.current?.focus(), 100)
  }, [])

  const switchThread = useCallback((threadId: string) => {
    setActiveThreadId(threadId)
    setSidebarOpen(false)
  }, [])

  const sendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || isLoading) return

    const trimmed = messageText.trim()
    setInputValue('')

    const userMsg: ChatMessage = {
      id: 'msg_' + Date.now().toString(),
      role: 'user',
      content: trimmed,
      timestamp: new Date(),
    }

    let targetThreadId = activeThreadId

    if (!targetThreadId) {
      const newThread: ConversationThread = {
        id: 'thread_' + Date.now().toString(),
        title: trimmed.length > 40 ? trimmed.substring(0, 40) + '...' : trimmed,
        messages: [userMsg],
        lastActivity: new Date(),
        status: 'active',
      }
      setThreads(prev => [newThread, ...prev])
      setActiveThreadId(newThread.id)
      targetThreadId = newThread.id
    } else {
      setThreads(prev =>
        prev.map(t => {
          if (t.id === targetThreadId) {
            const updatedMessages = [...t.messages, userMsg]
            const title = t.messages.length === 0
              ? (trimmed.length > 40 ? trimmed.substring(0, 40) + '...' : trimmed)
              : t.title
            return { ...t, messages: updatedMessages, lastActivity: new Date(), title }
          }
          return t
        })
      )
    }

    setIsLoading(true)

    try {
      const result = await callAIAgent(trimmed, AGENT_ID, {
        user_id: userId,
        session_id: sessionId,
      })

      let msgText = ''
      let category = 'GENERAL'
      let suggestions: string[] = []

      if (result.success) {
        const agentResult = result.response?.result || {}

        if (typeof agentResult.message === 'string') {
          msgText = agentResult.message
        } else if (typeof result.response?.message === 'string') {
          msgText = result.response.message
        } else if (typeof agentResult === 'string') {
          msgText = agentResult
        } else {
          msgText = JSON.stringify(agentResult)
        }

        category = agentResult.category || 'GENERAL'

        suggestions = Array.isArray(agentResult.suggestions)
          ? agentResult.suggestions.filter((s: unknown) => typeof s === 'string')
          : []
      } else {
        msgText = result.error || 'I apologize, but I encountered an issue. Please try again.'
        category = 'GENERAL'
        suggestions = ['Try Again', 'Hotel Info', 'Room Service']
      }

      const assistantMsg: ChatMessage = {
        id: 'msg_' + (Date.now() + 1).toString(),
        role: 'assistant',
        content: msgText,
        category,
        suggestions,
        timestamp: new Date(),
      }

      const finalThreadId = targetThreadId
      setThreads(prev =>
        prev.map(t => {
          if (t.id === finalThreadId) {
            return { ...t, messages: [...t.messages, assistantMsg], lastActivity: new Date() }
          }
          return t
        })
      )
    } catch {
      const errorMsg: ChatMessage = {
        id: 'msg_' + (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I apologize, but there was a connection issue. Please try again shortly.',
        category: 'GENERAL',
        suggestions: ['Try Again'],
        timestamp: new Date(),
      }

      const finalThreadId = targetThreadId
      setThreads(prev =>
        prev.map(t => {
          if (t.id === finalThreadId) {
            return { ...t, messages: [...t.messages, errorMsg], lastActivity: new Date() }
          }
          return t
        })
      )
    } finally {
      setIsLoading(false)
    }
  }, [activeThreadId, isLoading, userId, sessionId])

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(inputValue)
  }, [inputValue, sendMessage])

  const handleSuggestionClick = useCallback((suggestion: string) => {
    sendMessage(suggestion)
  }, [sendMessage])

  const handleQuickAction = useCallback((action: string) => {
    sendMessage(action)
  }, [sendMessage])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }, [inputValue, sendMessage])

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-card flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(prev => !prev)}
            className="p-2 hover:bg-secondary transition-colors lg:hidden"
            aria-label="Toggle sidebar"
          >
            <FiMenu className="w-5 h-5" />
          </button>
          <LuHotel className="w-6 h-6 text-primary" />
          <h1 className="font-serif text-lg tracking-wider font-light uppercase hidden sm:block">The Grand Hotel</h1>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-emerald-500 rounded-full" />
          <span className="text-xs tracking-[0.2em] uppercase text-muted-foreground font-light hidden sm:inline">Concierge</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 mr-2">
            <span className="text-xs tracking-wider uppercase text-muted-foreground font-light hidden md:inline">Sample Data</span>
            <Switch checked={sampleDataOn} onCheckedChange={setSampleDataOn} />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowActivityPanel(prev => !prev)}
            className="tracking-wider uppercase text-xs font-light"
          >
            <LuSparkles className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Activity</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowKBPanel(true)}
            className="tracking-wider uppercase text-xs font-light"
          >
            <LuBookOpen className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Knowledge</span>
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Overlay (mobile) */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/20 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            "fixed lg:relative z-50 lg:z-0 top-0 left-0 h-full w-80 bg-card border-r border-border flex flex-col transition-transform duration-300 ease-in-out",
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          <div className="p-6 border-b border-border flex-shrink-0">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-sm tracking-[0.2em] uppercase font-light">Conversations</h2>
              <div className="flex items-center gap-1">
                <button
                  onClick={createNewThread}
                  className="p-2 hover:bg-secondary transition-colors"
                  aria-label="New conversation"
                >
                  <FiPlus className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 hover:bg-secondary transition-colors lg:hidden"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-background border-border text-sm tracking-wide font-light"
              />
            </div>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-3 space-y-1">
              {filteredThreads.length === 0 ? (
                <div className="text-center py-8">
                  <FiMessageSquare className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground tracking-wider uppercase">No conversations yet</p>
                </div>
              ) : (
                filteredThreads.map(thread => (
                  <button
                    key={thread.id}
                    onClick={() => switchThread(thread.id)}
                    className={cn(
                      "w-full text-left p-4 transition-colors border border-transparent",
                      thread.id === activeThreadId
                        ? "bg-secondary border-border"
                        : "hover:bg-secondary/50"
                    )}
                  >
                    <div className="flex items-start justify-between mb-1">
                      <h3 className="text-sm tracking-wide font-light truncate pr-2">{thread.title}</h3>
                      <Badge variant="outline" className={cn("text-[10px] tracking-wider uppercase flex-shrink-0 border", thread.status === 'resolved' ? 'text-muted-foreground' : 'text-primary')}>
                        {thread.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground tracking-wide truncate">
                      {thread.messages.length > 0
                        ? thread.messages[thread.messages.length - 1].content.substring(0, 60)
                        : 'No messages yet'
                      }
                    </p>
                    <div className="flex items-center gap-1 mt-1.5">
                      <FiClock className="w-3 h-3 text-muted-foreground" />
                      <span className="text-[10px] text-muted-foreground tracking-wider">{formatDate(thread.lastActivity)}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </ScrollArea>

          {/* Agent Info */}
          <div className="p-4 border-t border-border flex-shrink-0">
            <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-2">Powered By</p>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-primary flex items-center justify-center flex-shrink-0">
                <LuHotel className="w-3 h-3 text-primary-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-xs tracking-wide font-light truncate">Hotel Concierge Agent</p>
                <p className="text-[10px] text-muted-foreground tracking-wider">
                  {isLoading ? 'Processing...' : 'Ready'}
                </p>
              </div>
              <span className={cn("w-2 h-2 rounded-full ml-auto flex-shrink-0", isLoading ? "bg-amber-400 animate-pulse" : "bg-emerald-500")} />
            </div>
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {activeThread && (activeThread.messages?.length ?? 0) > 0 ? (
            <>
              {/* Chat Messages */}
              <ScrollArea className="flex-1">
                <div className="max-w-3xl mx-auto py-6">
                  {activeThread.messages.map(msg => (
                    <div key={msg.id} className={cn("px-6 py-3", msg.role === 'user' ? 'flex justify-end' : 'flex justify-start')}>
                      {msg.role === 'assistant' && (
                        <div className="flex items-start gap-3 max-w-[85%]">
                          <div className="w-8 h-8 bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                            <LuHotel className="w-4 h-4 text-primary-foreground" />
                          </div>
                          <div className="min-w-0">
                            {msg.category && msg.category !== 'GENERAL' && (
                              <span className={cn("inline-block text-[10px] tracking-[0.15em] uppercase px-2 py-0.5 border mb-2", getCategoryColor(msg.category))}>
                                {msg.category.replace('_', ' ')}
                              </span>
                            )}
                            <div className="bg-card border border-border px-4 py-3">
                              <div className="text-foreground leading-relaxed">
                                {renderMarkdown(msg.content)}
                              </div>
                            </div>
                            <p className="text-[10px] text-muted-foreground tracking-wider mt-1.5 ml-1">
                              {formatTime(msg.timestamp)}
                            </p>
                          </div>
                        </div>
                      )}
                      {msg.role === 'user' && (
                        <div className="max-w-[75%]">
                          <div className="bg-primary text-primary-foreground px-4 py-3">
                            <p className="text-sm leading-relaxed tracking-wide font-light">{msg.content}</p>
                          </div>
                          <p className="text-[10px] text-muted-foreground tracking-wider mt-1.5 text-right mr-1">
                            {formatTime(msg.timestamp)}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}

                  {isLoading && <TypingIndicator />}

                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>

              {/* Suggestions */}
              {!isLoading && lastSuggestions.length > 0 && (
                <div className="border-t border-border bg-card px-6 py-3 flex-shrink-0">
                  <div className="max-w-3xl mx-auto overflow-x-auto">
                    <div className="flex gap-2">
                      {lastSuggestions.map((suggestion, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="border border-border px-3 py-1.5 text-sm tracking-wide font-light whitespace-nowrap cursor-pointer hover:bg-secondary transition-colors flex-shrink-0"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Input Bar */}
              <div className="border-t border-border bg-card px-6 py-4 flex-shrink-0">
                <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-center gap-3">
                  <Input
                    ref={inputRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="How can I help you?"
                    disabled={isLoading}
                    className="flex-1 bg-background border-border text-sm tracking-wide font-light py-5"
                  />
                  <Button
                    type="submit"
                    disabled={isLoading || !inputValue.trim()}
                    className="bg-primary text-primary-foreground px-4 py-5 tracking-wider uppercase text-xs font-normal hover:bg-primary/90 transition-colors"
                  >
                    {isLoading ? (
                      <LuLoader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FiSend className="w-4 h-4" />
                    )}
                  </Button>
                </form>
              </div>
            </>
          ) : (
            /* Empty / Welcome State */
            <div className="flex-1 flex flex-col overflow-auto">
              <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
                <div className="text-center mb-12 max-w-lg">
                  <div className="w-16 h-16 bg-primary mx-auto mb-6 flex items-center justify-center">
                    <LuHotel className="w-8 h-8 text-primary-foreground" />
                  </div>
                  <h2 className="font-serif text-2xl tracking-wider font-light uppercase mb-3">Welcome to The Grand Hotel</h2>
                  <p className="text-muted-foreground tracking-wide font-light leading-relaxed">
                    Your personal concierge, available 24/7. Ask about dining, spa services, local attractions, or anything else to enhance your stay.
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 w-full max-w-2xl">
                  <QuickActionCard
                    icon={<LuUtensils className="w-6 h-6" />}
                    label="Room Service"
                    description="Browse menus and place orders"
                    onClick={() => handleQuickAction('What room service options are available tonight?')}
                  />
                  <QuickActionCard
                    icon={<LuBedDouble className="w-6 h-6" />}
                    label="Housekeeping"
                    description="Request cleaning or supplies"
                    onClick={() => handleQuickAction('I need housekeeping service for my room')}
                  />
                  <QuickActionCard
                    icon={<LuUtensils className="w-6 h-6" />}
                    label="Local Dining"
                    description="Restaurant recommendations"
                    onClick={() => handleQuickAction('Can you recommend local restaurants nearby?')}
                  />
                  <QuickActionCard
                    icon={<LuSparkles className="w-6 h-6" />}
                    label="Spa & Wellness"
                    description="Book treatments and sessions"
                    onClick={() => handleQuickAction('What spa treatments do you offer?')}
                  />
                  <QuickActionCard
                    icon={<LuAlertCircle className="w-6 h-6" />}
                    label="Report Issue"
                    description="Let us know about any concerns"
                    onClick={() => handleQuickAction('I need to report an issue with my room')}
                  />
                  <QuickActionCard
                    icon={<LuInfo className="w-6 h-6" />}
                    label="Hotel Info"
                    description="Amenities, policies, and FAQs"
                    onClick={() => handleQuickAction('Tell me about the hotel amenities and facilities')}
                  />
                </div>
              </div>

              {/* Input Bar (Welcome State) */}
              <div className="border-t border-border bg-card px-6 py-4 flex-shrink-0">
                <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-center gap-3">
                  <Input
                    ref={inputRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="How can I help you?"
                    disabled={isLoading}
                    className="flex-1 bg-background border-border text-sm tracking-wide font-light py-5"
                  />
                  <Button
                    type="submit"
                    disabled={isLoading || !inputValue.trim()}
                    className="bg-primary text-primary-foreground px-4 py-5 tracking-wider uppercase text-xs font-normal hover:bg-primary/90 transition-colors"
                  >
                    {isLoading ? (
                      <LuLoader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FiSend className="w-4 h-4" />
                    )}
                  </Button>
                </form>
              </div>
            </div>
          )}
        </main>

        {/* Agent Activity Panel */}
        {showActivityPanel && (
          <aside className="w-80 border-l border-border bg-card flex-shrink-0 overflow-hidden hidden lg:block">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h3 className="font-serif text-sm tracking-[0.2em] uppercase font-light">Agent Activity</h3>
              <button onClick={() => setShowActivityPanel(false)} className="p-1 hover:bg-secondary transition-colors">
                <FiX className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 overflow-auto h-[calc(100%-3.5rem)]">
              <AgentActivityPanel
                isConnected={agentActivity.isConnected}
                events={agentActivity.events}
                thinkingEvents={agentActivity.thinkingEvents}
                lastThinkingMessage={agentActivity.lastThinkingMessage}
                activeAgentId={agentActivity.activeAgentId}
                activeAgentName={agentActivity.activeAgentName}
                isProcessing={agentActivity.isProcessing}
                className="border-0 shadow-none"
              />
            </div>
          </aside>
        )}
      </div>

      {/* Knowledge Base Panel */}
      <KnowledgeBasePanel isOpen={showKBPanel} onClose={() => setShowKBPanel(false)} />
    </div>
  )
}
