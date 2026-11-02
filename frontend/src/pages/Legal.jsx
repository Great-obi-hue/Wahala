import { Link } from 'react-router-dom'
import { Logo } from '../components/ui.jsx'
import { DOCS, ORDER, UPDATED } from './legal-content.js'

export default function Legal({ kind }) {
  const doc = DOCS[kind] || DOCS.terms
  return (
    <div className="legal">
      <Link to="/"><Logo size={34} /></Link>
      <h1>{doc.title}</h1>
      <p className="mu small-text">Last updated {UPDATED}</p>
      <p>{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.h}>
          <h3>{s.h}</h3>
          {(s.p || []).map((t, i) => <p key={i}>{t}</p>)}
          {s.ul && <ul>{s.ul.map((t, i) => <li key={i}>{t}</li>)}</ul>}
        </section>
      ))}
      <nav className="legal-nav">
        {ORDER.filter(([k]) => k !== kind).map(([k, l]) => (
          <Link key={k} to={`/${k === 'public' ? 'public-data' : k}`} className="small-link">{l}</Link>
        ))}
      </nav>
      <p><Link to="/" className="small-link">Back to Wahala</Link></p>
    </div>
  )
}
