import type { RefObject } from 'react';
import {
  Globe,
  LoaderCircle,
  MapPin,
  Navigation,
  PartyPopper,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Place } from '../types';
import { formatDistance, mapsDirectionsUrl, type DistanceUnit } from '../lib/format';
import { prioritizedCuisineTags } from '../data/taxonomy';
import { RouletteWheel, type WheelHandle } from './RouletteWheel';

export const WHEEL_LIMIT_OPTIONS = [12, 18, 24, 36, 48];

interface WheelStageProps {
  wheelRef: RefObject<WheelHandle | null>;
  wheelPlaces: Place[];
  totalMatches: number;
  wheelLimit: number;
  onWheelLimitChange: (limit: number) => void;
  loading: boolean;
  spinning: boolean;
  winner: Place | null;
  winnerIndex: number | null;
  hoveredIndex: number | null;
  onHoverIndex: (index: number | null) => void;
  onSpinStart: () => void;
  onSpinEnd: (index: number) => void;
  onTick: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  onSpinAgain: () => void;
  onRemoveWinner: (respin: boolean) => void;
  onReshuffle: () => void;
  unit: DistanceUnit;
  hasFetched: boolean;
  activeCuisines: string[];
}

export function WheelStage({
  wheelRef,
  wheelPlaces,
  totalMatches,
  wheelLimit,
  onWheelLimitChange,
  loading,
  spinning,
  winner,
  winnerIndex,
  hoveredIndex,
  onHoverIndex,
  onSpinStart,
  onSpinEnd,
  onTick,
  soundOn,
  onToggleSound,
  onSpinAgain,
  onRemoveWinner,
  onReshuffle,
  unit,
  hasFetched,
  activeCuisines,
}: WheelStageProps) {
  const controlsDisabled = spinning || loading;
  const sampled = totalMatches > wheelLimit;

  return (
    <section className={`wheel-stage${spinning ? ' is-spinning' : ''}`} aria-label="Restaurant roulette wheel">
      <div className="stage-head">
        <div className="stage-heading">
          <span className="stage-live">
            <span className="live-dot" aria-hidden="true" /> The main event
          </span>
          <h2 className="stage-title">Spin for supper</h2>
        </div>

        <div className="stage-tools">
          <label className="stage-select-wrap" title="How many matching spots to place on the wheel">
            <span className="sr-only">Places on the wheel</span>
            <select
              value={wheelLimit}
              disabled={controlsDisabled}
              onChange={(event) => onWheelLimitChange(Number(event.target.value))}
              aria-label="Places on the wheel"
            >
              {WHEEL_LIMIT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option} spots
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="stage-tool-button"
            onClick={onReshuffle}
            disabled={controlsDisabled || wheelPlaces.length < 2}
            title={sampled ? 'Randomly pick a new set of matching spots' : 'Shuffle the order of the wheel'}
          >
            <Shuffle size={16} aria-hidden="true" />
            <span>{sampled ? 'Reshuffle' : 'Shuffle'}</span>
          </button>
          <button
            type="button"
            className="stage-tool-button icon-only"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute wheel ticks' : 'Unmute wheel ticks'}
            title={soundOn ? 'Wheel ticks on' : 'Wheel ticks off'}
          >
            {soundOn ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="stage-wheel-area">
        <RouletteWheel
          ref={wheelRef}
          places={wheelPlaces}
          winnerIndex={winnerIndex}
          hoveredIndex={hoveredIndex}
          onHoverIndex={onHoverIndex}
          onSpinStart={onSpinStart}
          onSpinEnd={onSpinEnd}
          onTick={onTick}
          loading={loading}
          unit={unit}
        />
      </div>

      <div className="stage-bottom">
        {winner ? (
          <article className="winner-card" aria-live="polite">
            <div className="winner-head">
              <span className="winner-kicker">
                <PartyPopper size={15} aria-hidden="true" /> The wheel has spoken
              </span>
              {winnerIndex !== null && <span className="winner-rank">Slice #{winnerIndex + 1}</span>}
            </div>

            <div className="winner-body">
              <div className="winner-copy">
                <h3 className="winner-name">{winner.name}</h3>
                <p className="winner-tags">
                  {(winner.cuisineTags.length > 0
                    ? prioritizedCuisineTags(winner.cuisineTags, activeCuisines).slice(0, 3)
                    : [winner.categoryLabel]
                  ).join(' · ')}
                  {winner.website && (
                    <>
                      {' '}
                      <a className="winner-website" href={winner.website} target="_blank" rel="noreferrer">
                        <Globe size={13} aria-hidden="true" /> Website
                      </a>
                    </>
                  )}
                </p>
                {winner.address && <p className="winner-address">{winner.address}</p>}
              </div>
            </div>

            <div className="winner-pills">
              <span className={`status-pill hours-${winner.hours.state}`} title={winner.hours.detail}>
                <span className="status-dot" aria-hidden="true" />
                {winner.hours.label}
              </span>
              <span className="meta-pill">
                <MapPin size={13} aria-hidden="true" /> {formatDistance(winner.distanceKm, unit)} away
              </span>
            </div>

            <div className="winner-actions">
              <a
                className="btn btn-solid"
                href={mapsDirectionsUrl(winner.name, winner.lat, winner.lon)}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={15} aria-hidden="true" /> Directions
              </a>
              <button type="button" className="btn btn-outline" onClick={onSpinAgain} disabled={spinning || wheelPlaces.length === 0}>
                <RotateCcw size={15} aria-hidden="true" /> Spin again
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => onRemoveWinner(true)}
                disabled={spinning || wheelPlaces.length <= 1}
                title={wheelPlaces.length <= 1 ? 'Only one spot left on the wheel' : 'Take this spot off and spin again'}
              >
                <X size={15} aria-hidden="true" /> Remove &amp; re-spin
              </button>
            </div>
          </article>
        ) : loading ? (
          <div className="stage-message" role="status">
            <LoaderCircle className="spin" size={19} aria-hidden="true" />
            <div>
              <p className="stage-message-title">Scouting open spots…</p>
              <p className="stage-message-sub">Pulling live data from OpenStreetMap and checking who&apos;s open right now.</p>
            </div>
          </div>
        ) : spinning ? (
          <div className="stage-message" role="status">
            <Sparkles className="sparkle-pulse" size={19} aria-hidden="true" />
            <div>
              <p className="stage-message-title">The wheel is deciding…</p>
              <p className="stage-message-sub">No take-backs. Unless it lands somewhere closed — then definitely take-backs.</p>
            </div>
          </div>
        ) : wheelPlaces.length === 0 ? (
          <div className="stage-message">
            <div>
              <p className="stage-message-title">{hasFetched ? 'The wheel is hungry.' : 'Ready when you are.'}</p>
              <p className="stage-message-sub">
                {hasFetched
                  ? 'No open spots match these filters yet. Widen the radius or loosen a filter, then update the search.'
                  : 'Pick a location and radius above, then load your wheel.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="stage-message">
            <Sparkles size={19} aria-hidden="true" />
            <div>
              <p className="stage-message-title">Give it a spin.</p>
              <p className="stage-message-sub">
                {sampled
                  ? `${wheelPlaces.length} of ${totalMatches} matches were randomly picked for the wheel — every match has an equal shot.`
                  : `All ${totalMatches} matching ${totalMatches === 1 ? 'spot is' : 'spots are'} on the wheel. Tap the hub and let fate order.`}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
