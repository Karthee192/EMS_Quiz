import { useState } from 'react'
import { imageUrl } from '../questions/manifest'

interface Props {
  path: string
  label: string
  className?: string
}

/** Fills its box without cropping. Shows the label if the file can't be loaded. */
export function QuestionImage({ path, label, className = '' }: Props) {
  const [failedPath, setFailedPath] = useState<string | null>(null)
  if (failedPath === path) {
    return (
      <div className={`flex flex-col items-center justify-center bg-white text-ink ${className}`}>
        <span className="text-4xl font-semibold">{label}</span>
        <span className="mt-2">Image not available</span>
      </div>
    )
  }
  return (
    <img
      key={path}
      src={imageUrl(path)}
      alt={label}
      decoding="sync"
      onError={() => setFailedPath(path)}
      className={`bg-white object-contain ${className}`}
    />
  )
}
