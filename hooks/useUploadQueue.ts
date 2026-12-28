"use client"

import { useRef, useState } from "react"
import { scheduleUpload } from "@/lib/uploadScheduler"

export type UploadQueueStatus =
  | "queued"
  | "uploading"
  | "uploaded"
  | "failed"

export type UploadQueueItem<T> = {
  id: string
  file: File
  status: UploadQueueStatus
  progress: number
  error: string
  result: T | null
}

type UploadQueueOptions<T> = {
  maxFiles?: number
  concurrency?: number
  upload: (
    file: File,
    onProgress: (percentage: number) => void
  ) => Promise<T>
}

export default function useUploadQueue<T>({
  maxFiles = 10,
  concurrency = 2,
  upload,
}: UploadQueueOptions<T>) {
  const [items, setItems] = useState<UploadQueueItem<T>[]>([])

  const itemsRef = useRef<UploadQueueItem<T>[]>([])
  const activeRef = useRef(0)

  const uploadRef = useRef(upload)
  uploadRef.current = upload

  const workerLimit = Math.max(
    1,
    Math.min(2, concurrency)
  )

  function updateItems(
    updater: (
      current: UploadQueueItem<T>[]
    ) => UploadQueueItem<T>[]
  ) {
    const next = updater(itemsRef.current)

    itemsRef.current = next
    setItems(next)
  }

  function updateItem(
    id: string,
    patch: Partial<UploadQueueItem<T>>
  ) {
    updateItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, ...patch }
          : item
      )
    )
  }

  function processQueue() {
    while (activeRef.current < workerLimit) {
      const next = itemsRef.current.find(
        (item) => item.status === "queued"
      )

      if (!next) return

      activeRef.current += 1

            updateItem(next.id, {
        status: "uploading",
        progress: 0,
        error: "",
      })

      void scheduleUpload(() => uploadItem(next))
    }
  }

  async function uploadItem(
    item: UploadQueueItem<T>
  ) {
    try {
      const result = await uploadRef.current(
        item.file,
        (percentage) => {
          updateItem(item.id, {
            progress: Math.max(
              0,
              Math.min(99, Math.round(percentage))
            ),
          })
        }
      )

      updateItem(item.id, {
        status: "uploaded",
        progress: 100,
        result,
        error: "",
      })
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" &&
              error !== null &&
              "message" in error
            ? String(error.message)
            : "Upload unsuccessful. Please retry."

      updateItem(item.id, {
        status: "failed",
        error: message,
        result: null,
      })
    } finally {
      activeRef.current -= 1
      processQueue()
    }
  }

  function addFiles(
    files: File[] | FileList
  ) {
    const selected = Array.from(files)

    const availableSlots = Math.max(
      0,
      maxFiles - itemsRef.current.length
    )

    if (selected.length > availableSlots) {
      return {
        success: false,
        added: 0,
        error:
          `You can attach up to ${maxFiles} files. ` +
          `${availableSlots} slots remaining.`,
      }
    }

    const additions: UploadQueueItem<T>[] =
      selected.map((file) => ({
        id: crypto.randomUUID(),
        file,
        status: "queued",
        progress: 0,
        error: "",
        result: null,
      }))

    updateItems((current) => [
      ...current,
      ...additions,
    ])

    processQueue()

    return {
      success: true,
      added: additions.length,
      error: "",
    }
  }

  function retry(id: string) {
    const item = itemsRef.current.find(
      (entry) => entry.id === id
    )

    if (!item || item.status !== "failed") {
      return
    }

    updateItem(id, {
      status: "queued",
      progress: 0,
      error: "",
      result: null,
    })

    processQueue()
  }

  function remove(id: string) {
    const item = itemsRef.current.find(
      (entry) => entry.id === id
    )

    if (!item || item.status === "uploading") {
      return false
    }

    updateItems((current) =>
      current.filter((entry) => entry.id !== id)
    )

    return true
  }

  function clear() {
    if (
      activeRef.current > 0 ||
      itemsRef.current.some(
        (item) => item.status === "queued"
      )
    ) {
      return false
    }

    updateItems(() => [])

    return true
  }

  const uploading = items.some(
    (item) =>
      item.status === "queued" ||
      item.status === "uploading"
  )

  const hasFailures = items.some(
    (item) => item.status === "failed"
  )

  const uploadedItems = items.filter(
    (item) => item.status === "uploaded"
  )

  const results = uploadedItems.map(
    (item) => item.result as T
  )

  return {
    items,
    uploading,
    hasFailures,
    uploadedItems,
    results,
    remainingSlots: Math.max(
      0,
      maxFiles - items.length
    ),
    addFiles,
    retry,
    remove,
    clear,
  }
}