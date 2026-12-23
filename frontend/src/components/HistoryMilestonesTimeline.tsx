import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { Eyebrow } from './ui'
import type { HistoryMilestone } from '../data/content'

type HistoryMilestonesTimelineProps = {
  milestones: HistoryMilestone[]
  autoAdvanceMs?: number
  initialDelayMs?: number
}

export default function HistoryMilestonesTimeline({
  milestones,
  autoAdvanceMs = 6000,
  initialDelayMs = 2400,
}: HistoryMilestonesTimelineProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [prevIndex, setPrevIndex] = useState<number | null>(null)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [hasAdvancedOnce, setHasAdvancedOnce] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const [isPaused, setIsPaused] = useState(false)
  const [isHoveredOrFocused, setIsHoveredOrFocused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  const total = milestones.length

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.2 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const goTo = useCallback(
    (nextRaw: number, forcedDir?: 1 | -1) => {
      if (total === 0) return
      const next = ((nextRaw % total) + total) % total
      if (next === activeIndex) return
      setDirection(forcedDir ?? (next > activeIndex ? 1 : -1))
      setPrevIndex(activeIndex)
      setHasAdvancedOnce(true)
      setActiveIndex(next)
    },
    [activeIndex, total],
  )

  const goNext = useCallback(() => goTo(activeIndex + 1, 1), [activeIndex, goTo])
  const goPrev = useCallback(() => goTo(activeIndex - 1, -1), [activeIndex, goTo])

  // Clear exiting state after the crossfade completes
  useEffect(() => {
    if (prevIndex === null) return
    const cleanup = window.setTimeout(() => setPrevIndex(null), 900)
    return () => window.clearTimeout(cleanup)
  }, [prevIndex])

  useEffect(() => {
    if (total <= 1 || !isVisible || isPaused || isHoveredOrFocused || prefersReducedMotion) return
    const delay = hasAdvancedOnce ? autoAdvanceMs : initialDelayMs
    const timer = window.setTimeout(() => {
      goNext()
    }, delay)
    return () => window.clearTimeout(timer)
  }, [
    activeIndex,
    total,
    isVisible,
    hasAdvancedOnce,
    isPaused,
    isHoveredOrFocused,
    prefersReducedMotion,
    autoAdvanceMs,
    initialDelayMs,
    goNext,
  ])

  if (total === 0) return null

  const progressPercent = total > 1 ? (activeIndex / (total - 1)) * 100 : 100
  const motionPaused = isPaused || isHoveredOrFocused || !isVisible || prefersReducedMotion

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      goNext()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goPrev()
    }
  }

  return (
    <section
      ref={sectionRef}
      className={`section about-milestones-section${motionPaused ? ' is-motion-paused' : ''}`}
      data-direction={direction}
      aria-roledescription="carousel"
      aria-label="History and Milestones"
      onMouseEnter={() => setIsHoveredOrFocused(true)}
      onMouseLeave={() => setIsHoveredOrFocused(false)}
      onFocusCapture={() => setIsHoveredOrFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsHoveredOrFocused(false)
        }
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="wrap">
        <div className="milestones-header">
          <div className="milestones-heading-copy">
            <Eyebrow>Chronicle</Eyebrow>
            <h2>History &amp; Milestones</h2>
            <p className="milestones-lead">
              Key chapters in the growth of Saint Anthony&apos;s Technical and Vocational College in Emdibir.
            </p>
          </div>

          <div className="milestones-controls" aria-label="Timeline controls">
            <span className="milestones-counter" aria-live="polite">
              {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            <button
              type="button"
              className="milestone-ctrl-btn"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Resume automatic slideshow' : 'Pause automatic slideshow'}
              aria-pressed={isPaused}
              title={isPaused ? 'Play exhibition slideshow' : 'Pause exhibition slideshow'}
            >
              {isPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="milestone-ctrl-btn"
              onClick={goPrev}
              aria-label="Previous milestone"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="milestone-ctrl-btn"
              onClick={goNext}
              aria-label="Next milestone"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Chronological timeline track */}
        <div className="milestones-track-wrap" role="tablist" aria-label="Milestone years">
          <div className="milestones-track-line" aria-hidden="true">
            <div className="milestones-track-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="milestones-markers">
            {milestones.map((item, idx) => {
              const isActive = idx === activeIndex
              const isPassed = idx <= activeIndex
              return (
                <button
                  key={`${item.year}-${item.title}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${item.year}: ${item.title}`}
                  className={`milestone-marker${isActive ? ' is-active' : ''}${isPassed ? ' is-passed' : ''}`}
                  onClick={() => goTo(idx)}
                >
                  <span className="milestone-dot" aria-hidden="true" />
                  <span className="milestone-year-label">{item.year}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Exhibition crossfade viewport */}
        <div className="milestones-viewport">
          <div className="milestones-slides">
            {milestones.map((item, idx) => {
              const isActive = idx === activeIndex
              const isExiting = idx === prevIndex
              const stateClass = isActive
                ? ' is-active'
                : isExiting
                ? ' is-exiting'
                : ' is-idle'
              return (
                <article
                  key={`${item.year}-${item.title}`}
                  className={`milestone-slide${stateClass}`}
                  aria-hidden={!isActive}
                >
                  <div className="milestone-slide-card">
                    <figure className="milestone-photo-frame">
                      <img
                        src={item.image}
                        alt={item.alt}
                        className="milestone-photo"
                        loading={idx <= 1 ? 'eager' : 'lazy'}
                      />
                      <span className="milestone-photo-year">{item.year}</span>
                      <figcaption className="milestone-photo-caption">{item.caption}</figcaption>
                    </figure>

                    <div className="milestone-slide-body">
                      <div className="milestone-meta">
                        <span className="milestone-era-pill">{item.era}</span>
                        <span className="milestone-date-text">{item.year}</span>
                      </div>
                      <h3 className="milestone-slide-title">{item.title}</h3>
                      <p className="milestone-slide-desc">{item.description}</p>
                      <div className="milestone-slide-footer">
                        <span className="milestone-step-note">
                          Milestone {idx + 1} of {total}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
