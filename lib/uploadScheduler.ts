const MAX_CONCURRENT_UPLOADS = 2

let activeUploads = 0

const pendingUploads: Array<() => void> = []

function processQueue() {
  while (
    activeUploads < MAX_CONCURRENT_UPLOADS &&
    pendingUploads.length > 0
  ) {
    const next = pendingUploads.shift()

    if (!next) return

    activeUploads += 1
    next()
  }
}

export function scheduleUpload<T>(
  upload: () => Promise<T>
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    pendingUploads.push(() => {
      void Promise.resolve()
        .then(upload)
        .then(resolve, reject)
        .finally(() => {
          activeUploads -= 1
          processQueue()
        })
    })

    processQueue()
  })
}