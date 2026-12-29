// Writing assistant Zustand store — polish, format, outline, citations state
import { create } from 'zustand'

export type WritingMode = 'polish' | 'format' | 'outline' | 'citations'

export interface OutlineChapter {
  heading: string
  keyPoints: string[]
}

export interface CitationItem {
  topic: string
  suggestedSource: string
  searchKeyword: string
  format: string
}

interface WritingState {
  // Current mode
  mode: WritingMode
  setMode: (mode: WritingMode) => void

  // Input text
  inputText: string
  setInputText: (text: string) => void

  // Polish style
  polishStyle: 'academic' | 'casual' | 'concise'
  setPolishStyle: (style: 'academic' | 'casual' | 'concise') => void

  // Outline level
  outlineLevel: 'beginner' | 'intermediate' | 'advanced'
  setOutlineLevel: (level: 'beginner' | 'intermediate' | 'advanced') => void

  // Loading state
  loading: boolean
  setLoading: (loading: boolean) => void

  // Result states
  polishedText: string
  polishedChanges: { type: string; original: string; suggestion: string; reason: string }[]
  formattedText: string
  outline: { title: string; chapters: OutlineChapter[] } | null
  citations: CitationItem[]

  // Result setters
  setPolishedText: (text: string) => void
  setPolishedChanges: (changes: { type: string; original: string; suggestion: string; reason: string }[]) => void
  setFormattedText: (text: string) => void
  setOutline: (outline: { title: string; chapters: OutlineChapter[] } | null) => void
  setCitations: (citations: CitationItem[]) => void

  // Error
  error: string
  setError: (error: string) => void

  // Reset
  reset: () => void
}

export const useWritingStore = create<WritingState>((set) => ({
  mode: 'polish',
  setMode: (mode) => set({ mode }),

  inputText: '',
  setInputText: (inputText) => set({ inputText }),

  polishStyle: 'concise',
  setPolishStyle: (polishStyle) => set({ polishStyle }),

  outlineLevel: 'intermediate',
  setOutlineLevel: (outlineLevel) => set({ outlineLevel }),

  loading: false,
  setLoading: (loading) => set({ loading }),

  polishedText: '',
  polishedChanges: [],
  formattedText: '',
  outline: null,
  citations: [],

  setPolishedText: (polishedText) => set({ polishedText }),
  setPolishedChanges: (polishedChanges) => set({ polishedChanges }),
  setFormattedText: (formattedText) => set({ formattedText }),
  setOutline: (outline) => set({ outline }),
  setCitations: (citations) => set({ citations }),

  error: '',
  setError: (error) => set({ error }),

  reset: () => set({
    inputText: '',
    polishedText: '',
    polishedChanges: [],
    formattedText: '',
    outline: null,
    citations: [],
    error: '',
  }),
}))
