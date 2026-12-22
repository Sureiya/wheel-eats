import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { LoaderCircle } from 'lucide-react';
import type { Place } from '../types';
import {
  computeTargetRotation,
  easeOutQuint,
  mod,
  secureRandom,
  sliceColor,
  sliceIndexAtPointer,
  TAU,
} from '../lib/wheel';
import { formatDistance, type DistanceUnit } from '../lib/format';

export interface WheelHandle {
  spin: () => void;
}

interface RouletteWheelProps {
  places: Place[];
  winnerIndex: number | null;
  hoveredIndex: number | null;
  onHoverIndex: (index: number | null) => void;
  onSpinStart: () => void;
  onSpinEnd: (index: number) => void;
  onTick: () => void;
  loading: boolean;
  unit: DistanceUnit;
}

const FONT_STACK = '"DM Sans Variable", "DM Sans", system-ui, sans-serif';

function wheelFontSize(count: number): number {
  if (count <= 2) return 21;
  if (count <= 6) return 18;
  if (count <= 12) return 16.5;
  if (count <= 18) return 14.5;
  if (count <= 24) return 13;
  if (count <= 36) return 11.5;
  if (count <= 48) return 10;
  return 9;
}

export const RouletteWheel = forwardRef<WheelHandle, RouletteWheelProps>(function RouletteWheel(
  { places, winnerIndex, hoveredIndex, onHoverIndex, onSpinStart, onSpinEnd, onTick, loading, unit },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(520);

  const placesRef = useRef(places);
  const winnerRef = useRef(winnerIndex);
  const hoveredRef = useRef(hoveredIndex);
  const sizeRef = useRef(size);
  const unitRef = useRef(unit);
  const rotationRef = useRef(0);
  const spinningRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const labelCacheRef = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<AudioContext | null>(null);
  const lastTickAtRef = useRef(0);
  const onSpinStartRef = useRef(onSpinStart);
  const onSpinEndRef = useRef(onSpinEnd);
  const onTickRef = useRef(onTick);

  placesRef.current = places;
  winnerRef.current = winnerIndex;
  hoveredRef.current = hoveredIndex;
  sizeRef.current = size;
  unitRef.current = unit;
  onSpinStartRef.current = onSpinStart;
  onSpinEndRef.current = onSpinEnd;
  onTickRef.current = onTick;

  const getLabel = useCallback((ctx: CanvasRenderingContext2D, text: string, maxWidth: number, font: string): string => {
    const key = `${text}|${font}|${Math.round(maxWidth)}`;
    const cached = labelCacheRef.current.get(key);
    if (cached !== undefined) return cached;
    let result = text;
    if (ctx.measureText(text).width > maxWidth) {
      let low = 1;
      let high = text.length;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        const candidate = `${text.slice(0, mid).trimEnd()}…`;
        if (ctx.measureText(candidate).width <= maxWidth) low = mid;
        else high = mid - 1;
      }
      result = `${text.slice(0, Math.max(1, low)).trimEnd()}…`;
    }
    if (labelCacheRef.current.size > 2500) labelCacheRef.current.clear();
    labelCacheRef.current.set(key, result);
    return result;
  }, []);

  const draw = useCallback(
    (rotation: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const wheelPlaces = placesRef.current;
      const count = wheelPlaces.length;
      const s = sizeRef.current;
      if (s <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      if (canvas.width !== Math.round(s * dpr) || canvas.height !== Math.round(s * dpr)) {
        canvas.width = Math.round(s * dpr);
        canvas.height = Math.round(s * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, s, s);

      const cx = s / 2;
      const cy = s / 2;
      const outerR = s / 2 - 5;
      const R = outerR - 12;
      const hubR = Math.max(46, Math.min(60, R * 0.23));
      const activeMouse = hoveredRef.current;
      const winner = winnerRef.current;

      ctx.save();
      ctx.translate(cx, cy);

      // Outer dark rim with a soft inset shadow.
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, TAU);
      ctx.fillStyle = '#171612';
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R + 6, 0, TAU);
      ctx.strokeStyle = 'rgba(255, 248, 234, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      if (count === 0) {
        // Empty plate: quiet alternating slices.
        const emptySlices = 12;
        const emptyAngle = TAU / emptySlices;
        ctx.save();
        ctx.rotate(rotation * 0.15 - 0.12);
        for (let i = 0; i < emptySlices; i += 1) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, R, i * emptyAngle, (i + 1) * emptyAngle);
          ctx.closePath();
          ctx.fillStyle = i % 2 === 0 ? '#F5E9D2' : '#EFE0C4';
          ctx.fill();
        }
        ctx.restore();
        ctx.beginPath();
        ctx.arc(0, 0, R - 18, 0, TAU);
        ctx.setLineDash([3, 9]);
        ctx.strokeStyle = 'rgba(27, 26, 23, 0.28)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, TAU);
        ctx.strokeStyle = 'rgba(27, 26, 23, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Center plate under the hub.
        ctx.beginPath();
        ctx.arc(0, 0, hubR + 15, 0, TAU);
        ctx.fillStyle = '#171612';
        ctx.fill();
        ctx.restore();
        return;
      }

      const slice = TAU / count;
      const fontSize = wheelFontSize(count);
      const font = `700 ${fontSize}px ${FONT_STACK}`;
      const showMeta = count <= 20;
      const metaFont = `600 ${Math.max(9.5, fontSize - 3)}px ${FONT_STACK}`;
      const maxTextWidth = Math.max(40, R - 20 - (hubR + 26));

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.clip();
      ctx.rotate(rotation);

      for (let i = 0; i < count; i += 1) {
        const a0 = i * slice;
        const a1 = a0 + slice;
        const color = sliceColor(i);
        const place = wheelPlaces[i];

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R, a0, a1);
        ctx.closePath();
        ctx.fillStyle = color.bg;
        ctx.fill();
        if (count > 1) {
          ctx.strokeStyle = 'rgba(23, 22, 18, 0.22)';
          ctx.lineWidth = count > 40 ? 0.7 : 1.1;
          ctx.stroke();
        }

        const isWinner = winner === i;
        const isHovered = activeMouse === i && !isWinner;
        if (isWinner || isHovered) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, R, a0, a1);
          ctx.closePath();
          ctx.fillStyle = isWinner ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.18)';
          ctx.fill();
          ctx.strokeStyle = isWinner ? '#FFF8EA' : 'rgba(255, 248, 234, 0.85)';
          ctx.lineWidth = isWinner ? 3.2 : 2.2;
          ctx.stroke();
          ctx.restore();
        }

        // Labels are drawn radially, reading from the rim toward the hub.
        const mid = a0 + slice / 2;
        ctx.save();
        ctx.rotate(mid);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        if (count <= 2) {
          // For one or two slices, rotate less awkwardly and centre the label.
          ctx.font = font;
          ctx.fillStyle = color.fg;
          const label = getLabel(ctx, place.name, Math.min(maxTextWidth + 20, R * 0.9), font);
          ctx.fillText(label, R - 22, showMeta ? -7 : 0);
          if (showMeta) {
            ctx.font = metaFont;
            ctx.fillStyle = color.fg;
            ctx.globalAlpha = 0.82;
            ctx.fillText(formatDistance(place.distanceKm, unitRef.current), R - 22, 12);
          }
        } else {
          ctx.font = font;
          ctx.fillStyle = color.fg;
          const label = getLabel(ctx, place.name, maxTextWidth, font);
          ctx.fillText(label, R - 18, showMeta ? -6 : 0);
          if (showMeta) {
            ctx.font = metaFont;
            ctx.fillStyle = color.fg;
            ctx.globalAlpha = 0.8;
            ctx.fillText(formatDistance(place.distanceKm, unitRef.current), R - 18, 9);
          }
        }
        ctx.restore();
      }
      ctx.restore();

      // Tiny mustard rivets on the dark rim at each slice boundary.
      if (count <= 40 && count > 1) {
        ctx.fillStyle = '#F6B93B';
        for (let i = 0; i < count; i += 1) {
          const angle = rotation + i * slice;
          const rx = Math.cos(angle) * (R + 6.5);
          const ry = Math.sin(angle) * (R + 6.5);
          ctx.beginPath();
          ctx.arc(rx, ry, count > 24 ? 1.4 : 1.9, 0, TAU);
          ctx.fill();
        }
      }

      // Inner hub shadow plate (the real button is an HTML overlay).
      ctx.beginPath();
      ctx.arc(0, 0, hubR + 14, 0, TAU);
      ctx.fillStyle = '#171612';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, hubR + 11, 0, TAU);
      ctx.strokeStyle = 'rgba(255, 248, 234, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Crisp outer rim edge.
      ctx.beginPath();
      ctx.arc(0, 0, R + 0.5, 0, TAU);
      ctx.strokeStyle = 'rgba(255, 248, 234, 0.1)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    },
    [getLabel],
  );

  // Keep canvas synced with container size.
  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const update = () => {
      const width = element.clientWidth;
      if (width > 0) setSize(Math.floor(width));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    draw(rotationRef.current);
  }, [draw, places, winnerIndex, hoveredIndex, size, unit]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      void audioRef.current?.close().catch(() => undefined);
    };
  }, []);

  const spin = useCallback(() => {
    if (spinningRef.current || loading) return;
    const wheelPlaces = placesRef.current;
    const count = wheelPlaces.length;
    if (count === 0) return;

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const winner = Math.min(count - 1, Math.floor(secureRandom() * count));
    const jitter = secureRandom() * 2 - 1;
    const turns = reduced ? 2 : 6 + Math.floor(secureRandom() * 3);
    const duration = reduced ? 1300 : 5200 + secureRandom() * 800;
    const startRotation = rotationRef.current;
    const targetRotation = computeTargetRotation(startRotation, winner, count, jitter, turns);

    spinningRef.current = true;
    onSpinStartRef.current();

    let lastPointer = sliceIndexAtPointer(startRotation, count);
    const startTime = performance.now();

    const frame = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const rotation = startRotation + (targetRotation - startRotation) * easeOutQuint(t);
      rotationRef.current = rotation;
      draw(rotation);

      const pointerIndex = sliceIndexAtPointer(rotation, count);
      if (pointerIndex !== lastPointer) {
        lastPointer = pointerIndex;
        const tickNow = performance.now();
        if (tickNow - lastTickAtRef.current > 26) {
          lastTickAtRef.current = tickNow;
          onTickRef.current();
        }
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        rotationRef.current = targetRotation;
        spinningRef.current = false;
        draw(targetRotation);
        onSpinEndRef.current(winner);
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [draw, loading]);

  useImperativeHandle(ref, () => ({ spin }), [spin]);

  const handleMouseMove = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    if (spinningRef.current || loading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wheelPlaces = placesRef.current;
    const count = wheelPlaces.length;
    if (count === 0) {
      if (hoveredRef.current !== null) onHoverIndex(null);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const s = sizeRef.current;
    const x = ((event.clientX - rect.left) / rect.width) * s - s / 2;
    const y = ((event.clientY - rect.top) / rect.height) * s - s / 2;
    const radius = Math.hypot(x, y);
    const outerR = s / 2 - 5;
    const R = outerR - 12;
    const hubR = Math.max(46, Math.min(60, R * 0.23));
    if (radius < hubR + 10 || radius > R + 10) {
      if (hoveredRef.current !== null) onHoverIndex(null);
      return;
    }
    const angle = Math.atan2(y, x);
    const local = mod(angle - rotationRef.current, TAU);
    const index = Math.min(count - 1, Math.floor(local / (TAU / count)));
    if (hoveredRef.current !== index) onHoverIndex(index);
  };

  const handleMouseLeave = () => {
    if (hoveredRef.current !== null) onHoverIndex(null);
  };

  const hasPlaces = places.length > 0;
  const hubDisabled = loading || !hasPlaces;

  return (
    <div className={`wheel-canvas-wrap${hoveredIndex !== null && !loading ? ' has-hover' : ''}`} ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="wheel-canvas"
        role="img"
        aria-label={
          hasPlaces
            ? `Roulette wheel with ${places.length} ${places.length === 1 ? 'restaurant' : 'restaurants'}${
                winnerIndex !== null && places[winnerIndex] ? `. Winner: ${places[winnerIndex].name}` : ''
              }`
            : 'Empty roulette wheel. Search for restaurants to fill it.'
        }
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />

      <div className="wheel-pointer" aria-hidden="true">
        <svg viewBox="0 0 56 66" width="48" height="57">
          <path
            d="M28 63 L9.5 31.5 A21 21 0 1 1 46.5 31.5 Z"
            fill="#F6B93B"
            stroke="#171612"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="28" cy="23" r="5" fill="#171612" />
          <path d="M17 19 A12 12 0 0 1 25 12" fill="none" stroke="#FFF3CF" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>

      {loading && (
        <div className="wheel-loading-veil" aria-hidden="true">
          <div className="wheel-loading-pill">
            <LoaderCircle className="spin" size={17} /> Setting the table…
          </div>
        </div>
      )}

      <button
        type="button"
        className="wheel-hub"
        onClick={spin}
        disabled={hubDisabled}
        aria-label={
          loading
            ? 'Loading restaurants'
            : !hasPlaces
              ? 'Spin the wheel — add restaurants first'
              : 'Spin the wheel'
        }
      >
        {loading ? (
          <>
            <LoaderCircle className="spin" size={26} aria-hidden="true" />
            <span className="hub-label hub-label-small">Loading</span>
          </>
        ) : (
          <>
            <span className="hub-label">Spin</span>
            <span className="hub-sub">{hasPlaces ? `${places.length} spots` : 'empty'}</span>
          </>
        )}
      </button>
    </div>
  );
});
