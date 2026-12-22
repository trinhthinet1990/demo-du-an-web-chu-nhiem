import { Wrench } from 'lucide-react'

export default function PlaceholderPage({ title, milestone, description }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
        <Wrench className="w-6 h-6" />
      </div>
      <div className="inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
        {milestone}
      </div>
      <h1 className="text-lg font-bold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600 max-w-md mx-auto">{description}</p>
    </div>
  )
}
