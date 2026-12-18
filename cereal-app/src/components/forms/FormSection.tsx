interface FormSectionProps {
  number: number
  title: string
  children: React.ReactNode
}

export default function FormSection({
  number,
  title,
  children,
}: FormSectionProps) {
  return (
    <div className="border border-gray-200 rounded-xl p-4 flex flex-col gap-4">
      <div className="flex flex-row gap-4 items-center">
        <span className="bg-primary-500 rounded-full flex items-center justify-center text-white px-2 text-xl font-bold sm:text-2xl">
          {number}
        </span>
        <h2 className="text-xl sm:text-2xl">{title}</h2>
      </div>
      {children}
    </div>
  )
}
