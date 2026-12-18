export function Footer() {
  return (
    <footer className="mt-auto flex justify-center px-6 pt-8 pb-6">
      <p className="font-mono text-sm hover:[&>em]:text-primary-500 hover:[&>em]:animate-pulse">
        <span className="font-sans">v.{process.env.APP_VERSION}</span> - Coded
        with <em>♥</em> by CePro - {new Date().getFullYear()}
      </p>
    </footer>
  )
}
