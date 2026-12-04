import { Link } from 'react-router-dom'

const top = () => window.scrollTo(0, 0)

export function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 px-6 py-6 text-center text-xs text-muted">
      <Link to="/terms" onClick={top} className="underline hover:text-fg">
        Terms & Guidelines
      </Link>
      <span className="mx-2">·</span>
      <Link to="/privacy" onClick={top} className="underline hover:text-fg">
        Privacy
      </Link>
    </footer>
  )
}
