import { Construction } from 'lucide-react'

/**
 * Khung màn hình chờ trong giai đoạn dựng cấu trúc ban đầu.
 */
export function ScreenPlaceholder({ title, audience, description }) {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Construction className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            Đối tượng: {audience}
          </span>
          <h1 className="mt-2 text-lg font-semibold text-slate-900 sm:text-xl">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {description}
          </p>
        </div>
      </div>
    </section>
  )
}
