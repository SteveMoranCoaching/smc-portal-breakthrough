import * as tus from "tus-js-client"
import { supabase } from "@/lib/supabase"

type UploadProgress = {
  percentage: number
  uploadedBytes: number
  totalBytes: number
  bytesPerSecond: number
  secondsRemaining: number | null
}

type UploadExerciseMediaArgs = {
  file: File
  folder: "videos" | "thumbnails"
  onProgress?: (progress: UploadProgress) => void
}

const BUCKET = "exercise-demo-videos"
const MAX_FILE_SIZE = 500 * 1024 * 1024

export async function uploadExerciseMedia({
  file,
  folder,
  onProgress,
}: UploadExerciseMediaArgs): Promise<string> {
  if (!file.size) {
    throw new Error("The selected file is empty.")
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File exceeds the 500MB upload limit.")
  }

  const expectedType =
    folder === "videos" ? "video/" : "image/"

  if (!file.type.startsWith(expectedType)) {
    throw new Error(
      folder === "videos"
        ? "Please select a valid video file."
        : "Please select a valid image file."
    )
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError || !session) {
    throw new Error(
      "Your session has expired. Please refresh and try again."
    )
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL

  if (!supabaseUrl) {
    throw new Error("Supabase URL is not configured.")
  }

  const storageUrl = new URL(supabaseUrl)

  if (storageUrl.hostname.endsWith(".supabase.co")) {
    storageUrl.hostname = storageUrl.hostname.replace(
      ".supabase.co",
      ".storage.supabase.co"
    )
  }

  const endpoint =
    `${storageUrl.origin}/storage/v1/upload/resumable`

  const safeName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    "-"
  )

  const uploadId = Array.from(
  crypto.getRandomValues(new Uint8Array(16)),
  (byte) => byte.toString(16).padStart(2, "0")
).join("")

const path =
  `${folder}/${session.user.id}/${uploadId}-${safeName}`

  const startedAt = Date.now()

  return new Promise<string>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint,

      retryDelays: [0, 3000, 5000, 10000, 20000],

      headers: {
        authorization: `Bearer ${session.access_token}`,
      },

      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,

      metadata: {
        bucketName: BUCKET,
        objectName: path,
        contentType: file.type,
        cacheControl: "3600",
      },

      chunkSize: 6 * 1024 * 1024,

      onError(error) {
        reject(
          new Error(
            error.message || "Exercise media upload failed."
          )
        )
      },

      onProgress(uploadedBytes, totalBytes) {
        const elapsedSeconds =
          (Date.now() - startedAt) / 1000

        const bytesPerSecond =
          elapsedSeconds > 0
            ? uploadedBytes / elapsedSeconds
            : 0

        const remainingBytes =
          totalBytes - uploadedBytes

        const secondsRemaining =
          bytesPerSecond > 0
            ? remainingBytes / bytesPerSecond
            : null

        const percentage =
          totalBytes > 0
            ? Math.min(
                99,
                Math.round(
                  (uploadedBytes / totalBytes) * 100
                )
              )
            : 0

        onProgress?.({
          percentage,
          uploadedBytes,
          totalBytes,
          bytesPerSecond,
          secondsRemaining,
        })
      },

      onSuccess() {
        onProgress?.({
          percentage: 100,
          uploadedBytes: file.size,
          totalBytes: file.size,
          bytesPerSecond:
            file.size /
            Math.max(
              1,
              (Date.now() - startedAt) / 1000
            ),
          secondsRemaining: 0,
        })

        resolve(path)
      },
    })

    upload.start()
  })
}