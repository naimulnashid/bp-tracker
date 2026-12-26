'use client';

import { useEffect, useRef, useState } from 'react';

const FILM = '/tour/bp-tracker-tour.mp4';
const LENGTH = '1 minute 42 seconds';

/**
 * The product film, served from this site. Nothing but the poster loads until it
 * is played. A big play button covers the poster, which otherwise passes for a
 * screenshot, and hands over to the browser's own controls. Without JavaScript
 * those show from the start and the button never does.
 */
export function TourFilm() {
  const film = useRef<HTMLVideoElement>(null);
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    // A film the browser is already playing or holding part-way keeps its controls.
    const el = film.current;
    if (el && el.paused && el.currentTime === 0) setCovered(true);
  }, []);

  const play = () => {
    const el = film.current;
    if (!el) return;
    setCovered(false);
    el.focus({ preventScroll: true });
    el.play().catch(() => setCovered(true));
  };

  return (
    <div className="relative">
      <video
        ref={film}
        controls={!covered}
        playsInline
        preload="none"
        width={1920}
        height={1080}
        poster="/tour/poster.webp"
        aria-label={`A tour of BP Tracker, ${LENGTH}, narrated`}
        onPlay={() => setCovered(false)}
        onEnded={(e) => {
          e.currentTarget.load(); // back to the poster
          setCovered(true);
        }}
        // The film is nearly as dark as the page: the card border would not show.
        className="block h-auto w-full rounded-card border-2 border-border-input bg-canvas"
      >
        <source src={FILM} type="video/mp4" />
        <track kind="captions" src="/tour/bp-tracker-tour.vtt" srcLang="en" label="English" />
        <a href={FILM}>Download the film (MP4)</a>
      </video>
      {covered ? (
        <button
          type="button"
          onClick={play}
          aria-label={`Play the tour, ${LENGTH}`}
          className="group absolute inset-0 grid w-full cursor-pointer place-items-center rounded-card"
        >
          <span className="grid size-29 place-items-center rounded-full bg-accent-fill text-on-accent shadow-(--shadow-pop) transition-[transform,box-shadow] duration-(--dur-fast) ease-(--ease) group-hover:scale-[1.07] group-hover:shadow-[0_8px_28px_-6px_var(--accent-glow),0_0_0_8px_var(--accent-dim)] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-14.5">
              <path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z" />
            </svg>
          </span>
        </button>
      ) : null}
    </div>
  );
}
