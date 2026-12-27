import { QuestionImage } from '../../components/QuestionImage'

export function Preview({ path, label, live }: { path: string; label: string; live: boolean }) {
  return (
    <figure>
      <QuestionImage path={path} label={label} className="aspect-video w-full rounded-md" />
      <figcaption className={`mt-1 text-sm ${live ? 'font-semibold text-caution' : 'text-quiet'}`}>
        {label}: {live ? 'on stage now' : 'only you can see this'}
      </figcaption>
    </figure>
  )
}
