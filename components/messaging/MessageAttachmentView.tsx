"use client"

import {
  useEffect,
  useRef,
  useState,
} from "react"

import useMessageAttachment from "@/hooks/useMessageAttachment"

type MessageAttachmentViewProps = {
  messageId: string
  attachmentIndex: number
  attachmentType: string | null
  attachmentName: string | null
}

export default function MessageAttachmentView({
  messageId,
  attachmentIndex,
  attachmentType,
  attachmentName,
}: MessageAttachmentViewProps) {
  const [videoOpen, setVideoOpen] = useState(false)
  const [imageOpen, setImageOpen] = useState(false)
  const [mediaError, setMediaError] = useState(false)

  const imageRef = useRef<HTMLDivElement>(null)

  const {
    url: attachmentUrl,
    loading,
    downloading,
    error,
    load,
    download,
  } = useMessageAttachment(
    messageId,
    attachmentIndex
  )

  const isImage = attachmentType === "image"
  const isVideo = attachmentType === "video"
  const isFile = attachmentType === "file"

  useEffect(() => {
    if (!isImage) return

    const element = imageRef.current

    if (!element) return

    if (!("IntersectionObserver" in window)) {
      void load()
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some(
            (entry) => entry.isIntersecting
          )
        ) {
          observer.disconnect()
          void load()
        }
      },
      {
        rootMargin: "250px",
      }
    )

    observer.observe(element)

    return () => observer.disconnect()
  }, [isImage, load])

  useEffect(() => {
    if (!imageOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setImageOpen(false)
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    )

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      )
    }
  }, [imageOpen])

  async function openImage() {
    setMediaError(false)

    const url = await load(mediaError)

    if (url) setImageOpen(true)
  }

  async function openVideo() {
    setMediaError(false)

    const url = await load(mediaError)

    if (url) setVideoOpen(true)
  }

  async function retryImage() {
    setMediaError(false)
    await load(true)
  }

  return (
    <div className="mb-2 min-w-0">
      {isImage && (
        <div
          ref={imageRef}
          className="
            w-[280px] max-w-full
            overflow-hidden rounded-xl
          "
        >
          {attachmentUrl && !mediaError ? (
            <button
              type="button"
              aria-label="View image"
              onClick={openImage}
              className="block w-full"
            >
              <img
                src={attachmentUrl}
                alt={attachmentName || "Image"}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setMediaError(true)}
                className="
                  aspect-[4/3] w-full
                  bg-black/15 object-contain
                "
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={retryImage}
              disabled={loading}
              className="
                flex aspect-[4/3] w-full
                flex-col items-center
                justify-center gap-2
                bg-[#151515] text-smc-gold
              "
            >
              {loading ? (
                <span
                  className="
                    h-6 w-6 animate-spin rounded-full
                    border-2 border-white/15
                    border-t-smc-gold
                  "
                />
              ) : (
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <rect
                    x="3"
                    y="3"
                    width="18"
                    height="18"
                    rx="3"
                  />
                  <circle
                    cx="8.5"
                    cy="8.5"
                    r="1.5"
                  />
                  <path d="m21 15-5-5L5 21" />
                </svg>
              )}

              <span className="text-xs text-white/60">
                {loading
                  ? "Loading image..."
                  : error || mediaError
                    ? "Tap to retry"
                    : "Load image"}
              </span>
            </button>
          )}
        </div>
      )}

      {isVideo && (
        <div
          className="
            w-[250px] max-w-full
            overflow-hidden rounded-xl
            bg-black/20
          "
        >
          {videoOpen &&
          attachmentUrl &&
          !mediaError ? (
            <video
              src={attachmentUrl}
              controls
              playsInline
              preload="metadata"
              onError={() => {
                setMediaError(true)
                setVideoOpen(false)
              }}
              className="
                aspect-video w-full
                bg-black object-contain
              "
            />
          ) : (
            <button
              type="button"
              aria-label="Load video"
              onClick={openVideo}
              disabled={loading}
              className="
                flex aspect-video w-full
                flex-col items-center
                justify-center gap-2
                bg-[#151515] text-smc-gold
              "
            >
              {loading ? (
                <span
                  className="
                    h-8 w-8 animate-spin rounded-full
                    border-2 border-white/15
                    border-t-smc-gold
                  "
                />
              ) : (
                <svg
                  width="42"
                  height="42"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                  />
                  <path
                    d="m10 8 6 4-6 4V8Z"
                    fill="currentColor"
                  />
                </svg>
              )}

              <span className="text-xs text-white/60">
                {loading
                  ? "Loading video..."
                  : error || mediaError
                    ? "Tap to retry"
                    : "Tap to load video"}
              </span>
            </button>
          )}

          <div className="truncate px-2.5 py-2 text-xs">
            {attachmentName || "Video"}
          </div>
        </div>
      )}

      {isFile && (
        <button
          type="button"
          onClick={download}
          disabled={downloading}
          className="
            block w-full break-all
            rounded-lg bg-black/10
            p-2 text-left text-sm underline
          "
        >
          {attachmentName || "Download file"}
        </button>
      )}

      <button
        type="button"
        onClick={download}
        disabled={downloading}
        className="
          mt-1 inline-flex items-center gap-1
          text-[11px] font-medium opacity-60
          hover:opacity-100
          disabled:opacity-40
        "
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 16v5h14v-5" />
        </svg>

        {downloading
          ? "Preparing..."
          : "Download"}
      </button>

      {error && (
        <p
          role="alert"
          className="mt-1 text-[11px] opacity-75"
        >
          {error}
        </p>
      )}

      {imageOpen && attachmentUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          className="
            fixed inset-0 z-[150] flex
            items-center justify-center
            bg-black/95 p-3
          "
        >
          <button
            type="button"
            aria-label="Close image"
            onClick={() => setImageOpen(false)}
            className="
              absolute right-4
              top-[calc(env(safe-area-inset-top)+12px)]
              flex h-11 w-11 items-center
              justify-center rounded-full
              bg-white/10 text-2xl text-white
            "
          >
            ×
          </button>

          {mediaError ? (
            <button
              type="button"
              onClick={retryImage}
              className="text-sm text-smc-gold"
            >
              {loading
                ? "Loading image..."
                : "Unable to load image. Tap to retry."}
            </button>
          ) : (
            <img
              src={attachmentUrl}
              alt={attachmentName || "Image"}
              referrerPolicy="no-referrer"
              onError={() => setMediaError(true)}
              className="
                max-h-[85dvh] max-w-full
                object-contain
              "
            />
          )}
        </div>
      )}
    </div>
  )
}