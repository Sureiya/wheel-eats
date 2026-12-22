import { useEffect, useRef } from 'react';
import { ArrowUpRight, LoaderCircle, MapPin, UtensilsCrossed, X } from 'lucide-react';
import type { Place } from '../types';
import { formatDistance, mapsSearchUrl, type DistanceUnit } from '../lib/format';
import { sliceColor } from '../lib/wheel';
import { prioritizedCuisineTags } from '../data/taxonomy';

interface PlaceListProps {
  places: Place[];
  totalMatches: number;
  winnerIndex: number | null;
  hoveredIndex: number | null;
  onHoverIndex: (index: number | null) => void;
  onRemove: (id: string) => void;
  onResetFilters: () => void;
  onWidenRadius?: () => void;
  loading: boolean;
  spinning: boolean;
  hasFetched: boolean;
  unit: DistanceUnit;
  cityLabel: string;
  activeCuisines: string[];
}

export function PlaceList({
  places,
  totalMatches,
  winnerIndex,
  hoveredIndex,
  onHoverIndex,
  onRemove,
  onResetFilters,
  onWidenRadius,
  loading,
  spinning,
  hasFetched,
  unit,
  cityLabel,
  activeCuisines,
}: PlaceListProps) {
  const empty = !loading && hasFetched && places.length === 0;
  const sampled = totalMatches > places.length && places.length > 0;
  const listRef = useRef<HTMLUListElement>(null);
  const winnerId = winnerIndex !== null ? places[winnerIndex]?.id : undefined;

  // Bring the winning row into view inside the list without scrolling the page.
  useEffect(() => {
    const list = listRef.current;
    if (!list || !winnerId) return;
    const row = list.querySelector<HTMLElement>(`[data-place-id="${CSS.escape(winnerId)}"]`);
    if (!row) return;
    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.top < listRect.top || rowRect.bottom > listRect.bottom) {
      const offset = rowRect.top - listRect.top + list.scrollTop - 8;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      list.scrollTo({ top: Math.max(0, offset), behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [winnerId]);

  return (
    <section className="list-card" aria-label="Restaurants on the wheel">
      <div className="panel-heading list-heading">
        <div>
          <p className="panel-kicker">In the running</p>
          <h2 className="panel-title">
            {places.length > 0 ? `${places.length} on the wheel` : 'Your shortlist'}
          </h2>
        </div>
        {places.length > 0 && (
          <span className="list-location" title={cityLabel}>
            <MapPin size={14} aria-hidden="true" /> {cityLabel}
          </span>
        )}
      </div>

      {sampled && (
        <p className="list-sampling-note">
          Randomly picked from {totalMatches} matches. Reshuffle or narrow your filters to change the line-up.
        </p>
      )}

      {loading && places.length === 0 && (
        <ul className="place-list skeleton-list" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((index) => (
            <li key={index} className="place-skeleton">
              <span className="skeleton skeleton-rank" />
              <span className="skeleton-lines">
                <span className="skeleton skeleton-title" />
                <span className="skeleton skeleton-sub" />
              </span>
            </li>
          ))}
        </ul>
      )}

      {!loading && !hasFetched && places.length === 0 && (
        <div className="list-empty list-empty-soft">
          <span className="empty-icon" aria-hidden="true">
            <UtensilsCrossed size={24} />
          </span>
          <h3>Nothing cooking yet</h3>
          <p>Choose a location and hit “Load my wheel”. Matching open spots will land here.</p>
        </div>
      )}

      {empty && (
        <div className="list-empty">
          <span className="empty-icon" aria-hidden="true">
            <UtensilsCrossed size={24} />
          </span>
          <h3>No open spots match</h3>
          <p>
            Nothing within this radius fits every filter right now. Try widening the radius, allowing unlisted hours,
            or clearing a craving or two.
          </p>
          <div className="empty-actions">
            <button type="button" className="btn btn-solid btn-small" onClick={onResetFilters}>
              Reset filters
            </button>
            {onWidenRadius && (
              <button type="button" className="btn btn-outline btn-small" onClick={onWidenRadius}>
                Widen radius
              </button>
            )}
          </div>
        </div>
      )}

      {places.length > 0 && (
        <ul className="place-list" ref={listRef} onMouseLeave={() => onHoverIndex(null)}>
          {places.map((place, index) => {
            const color = sliceColor(index);
            const isWinner = winnerIndex === index;
            const isHovered = hoveredIndex === index;
            const tags = prioritizedCuisineTags(place.cuisineTags, activeCuisines).slice(0, 2).join(' · ');
            const showCategory = tags.length === 0 || tags.toLowerCase() !== place.categoryLabel.toLowerCase();
            return (
              <li
                key={place.id}
                data-place-id={place.id}
                className={`place-item${isWinner ? ' is-winner' : ''}${isHovered ? ' is-hovered' : ''}`}
                onMouseEnter={() => {
                  if (!spinning) onHoverIndex(index);
                }}
              >
                <span
                  className="place-rank"
                  style={{ backgroundColor: color.bg, color: color.fg }}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <div className="place-copy">
                  <div className="place-name-row">
                    <h3 className="place-name">{place.name}</h3>
                    {isWinner && <span className="winner-tag">Winner</span>}
                  </div>
                  <p className="place-tags">
                    {tags}
                    {tags && showCategory && <span className="tag-sep">·</span>}
                    {showCategory && place.categoryLabel}
                  </p>
                  <p className="place-meta">
                    <span className={`hours-inline hours-${place.hours.state}`} title={place.hours.detail}>
                      <span className="status-dot" aria-hidden="true" />
                      {place.hours.label}
                    </span>
                    <span className="meta-sep" aria-hidden="true">
                      ·
                    </span>
                    <span>{formatDistance(place.distanceKm, unit)}</span>
                  </p>
                </div>
                <div className="place-actions">
                  <a
                    className="place-icon-button"
                    href={mapsSearchUrl(place.name, place.lat, place.lon)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${place.name} in Google Maps`}
                    title="Open in Google Maps"
                  >
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className="place-icon-button"
                    onClick={() => onRemove(place.id)}
                    disabled={spinning || loading || places.length <= 1}
                    aria-label={`Remove ${place.name} from the wheel`}
                    title={places.length <= 1 ? 'Keep at least one spot on the wheel' : 'Remove from wheel'}
                  >
                    {loading ? <LoaderCircle className="spin" size={15} /> : <X size={16} aria-hidden="true" />}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
