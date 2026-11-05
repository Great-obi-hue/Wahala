import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Ankara from '../components/Ankara.jsx'
import LagosSkyline from '../components/LagosSkyline.jsx'
import './about.css'

export default function About() {
  const [pct, setPct] = useState(0)
  useEffect(() => {
    const on = () => {
      const h = document.documentElement
      const max = h.scrollHeight - h.clientHeight
      setPct(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  return (
    <article className="about">
      <div className="about-progress" style={{ width: `${pct}%` }} aria-hidden="true" />

      <header className="about-hero">
        <LagosSkyline className="about-skyline" />
        <div className="about-hero-text">
          <span className="about-kicker">Our story · 2 min read</span>
          <h1>Why we created <span className="grad-text">Wahala</span> 💛</h1>
        </div>
      </header>
      <Ankara height={20} className="about-band" />

      <div className="about-body">
        <p className="about-lead">Have you ever made a mistake that taught you a lesson you wish someone had told you earlier?</p>

        <p>Maybe you trusted the wrong person, lost money to a scam, made a poor financial decision, experienced a difficult relationship or found yourself in a situation you weren’t prepared for.</p>
        <p>We’ve all had experiences that changed the way we see things.</p>
        <p>But here’s something interesting: while these experiences teach us valuable lessons, many of those lessons never travel beyond our private conversations.</p>
        <p>Someone shares their experience with a friend. Another person discusses theirs in a WhatsApp group. Some lessons are buried in social media comments, while others are never shared at all.</p>

        <p className="about-highlight">Meanwhile, someone somewhere is about to make the same mistake.</p>

        <p>That’s the thought behind Wahala.</p>
        <p>We created Wahala to give people a place to share their real-life experiences, the mistakes they’ve made and the lessons they’ve learnt along the way.</p>
        <p>A place where your story doesn’t have to be perfect, your experience doesn’t have to be extraordinary, and you don’t have to pretend you’ve figured everything out.</p>
        <p>Because sometimes, reading someone’s honest experience is enough to make you reconsider a decision.</p>

        <div className="about-imagine">
          <div><span>🚨</span><p>Imagine learning how to recognise a scam because someone shared how they were scammed.</p></div>
          <div><span>💔</span><p>Imagine avoiding a relationship mistake because someone was brave enough to talk about theirs.</p></div>
        </div>

        <p>That’s the kind of impact we want Wahala to create.</p>
        <p>We believe our experiences can become useful lessons for others.</p>
        <p>And we believe that when people share honestly, everyone has something to learn.</p>

        <Ankara height={14} className="about-band thin" />

        <p>Wahala is more than a place to post stories. It’s a community we hope to build together.</p>
        <p>So, whatever life has taught you, your experience might be the lesson someone else needs.</p>

        <blockquote className="about-quote">One person’s mistake could become another person’s wisdom.</blockquote>

        <section className="about-end">
          <h2>Welcome to Wahala. 💛</h2>
          <p>Real stories. Honest lessons. A community that learns together.</p>
          <div className="about-cta">
            <Link className="btn" to="/">Join the conversation</Link>
            <Link className="btn ghost" to="/post">Share your story</Link>
          </div>
        </section>
      </div>
    </article>
  )
}
