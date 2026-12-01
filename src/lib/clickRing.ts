import type { AnimationEvent, MouseEvent } from 'react'

/**
 * Plays the click ring of a `.btn-fx` element (styles in index.css). A data attribute, not a class,
 * so a re-render that changes `className` doesn't cut the animation off.
 */
export function startClickRing({ currentTarget }: MouseEvent<HTMLElement>) {
  currentTarget.removeAttribute('data-ring')
  void currentTarget.offsetWidth // reflow, so a quick second click starts the ring again
  currentTarget.setAttribute('data-ring', '')
}

export function endClickRing({ currentTarget, animationName }: AnimationEvent<HTMLElement>) {
  if (animationName === 'btn-ring') currentTarget.removeAttribute('data-ring')
}
