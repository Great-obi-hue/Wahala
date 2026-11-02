import { Logo } from './ui.jsx'

/** Split screen: Ankara-pattern brand panel on the left (desktop), form on the right. */
export default function AuthShell({ children }) {
  return (
    <div className="auth-split">
      <aside className="auth-art">
        <div className="auth-art-inner">
          <Logo size={64} dark />
          <h2>Real stories.<br />Real mistakes.<br />Real lessons.</h2>
          <ul>
            <li>Learn from what happened to someone else, so it does not happen to you.</li>
            <li>Join circles for your campus, area or hustle.</li>
            <li>See what is happening around you, live.</li>
          </ul>
        </div>
      </aside>
      <main className="auth-side">
        <div className="auth-box">
          <div className="auth-mobile-logo"><Logo size={40} /></div>
          {children}
        </div>
      </main>
    </div>
  )
}
