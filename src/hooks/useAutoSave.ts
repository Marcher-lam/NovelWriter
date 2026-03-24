import { useEffect, useCallback, useRef } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { fileSystem } from '@/services/fileSystem'

interface UseAutoSaveOptions {
  filePath: string | null
  content: string
  debounceMs?: number
}

export function useAutoSave({ filePath, content, debounceMs = 1000 }: UseAutoSaveOptions) {
  const setSaveStatus = useProjectStore((state) => state.setSaveStatus)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const save = useCallback(async () => {
    if (!filePath) return

    setSaveStatus('saving')

    try {
      await fileSystem.writeFile(filePath, content)
      setSaveStatus('saved')
    } catch (error) {
      console.error('Failed to save:', error)
      setSaveStatus('error')
    }
  }, [filePath, content, setSaveStatus])

  const saveNow = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    await save()
  }, [save])

  useEffect(() => {
    if (!filePath) return

    // Clear existing timer
    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    // Set up debounced save
    timerRef.current = setTimeout(() => {
      save()
    }, debounceMs)

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [content, filePath, debounceMs, save])

  // Save on unmount (e.g., when switching chapters or closing app)
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
      // Perform a final save
      save().catch(console.error)
    }
  }, [save])

  return { saveNow }
}
