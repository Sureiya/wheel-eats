import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CircleAlert,
  Clock,
  Dices,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { DEFAULT_FILTERS, type Filters, type LocationResult, type Place } from './types';
import {
  DEFAULT_LOCATION,
  DEFAULT_RADIUS_KM,
  DEMO_FALLBACK_MIN_RADIUS_KM,
  createDemoPlaces,
} from './data/demo';
import { GeocodeError, geocodeFirst, reverseLocation } from './lib/geocode';
import { loadPlacesNear } from './lib/overpass';
import { describeFilters, filterPlaces, pickWheelPlaces } from './lib/filters';
import { formatLocalTime, getTimezone } from './lib/hours';
import { FinderPanel, type RadiusUnit } from './components/FinderPanel';
import { WheelStage, WHEEL_LIMIT_OPTIONS } from './components/WheelStage';
import { MapPanel } from './components/MapPanel';
import { PlaceList } from './components/PlaceList';
import type { WheelHandle } from './components/RouletteWheel';
import { formatRadius } from './lib/format';

interface Prefs {
  unit: RadiusUnit;
  soundOn: boolean;
  wheelLimit: number;
}

const PREFS_KEY = 'wheelEats.prefs.v1';

function loadPrefs(): Prefs {
  const fallback: Prefs = { unit: 'km', soundOn: true, wheelLimit: 24 };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    const unit: RadiusUnit = parsed.unit === 'mi' ? 'mi' : 'km';
    const soundOn = typeof parsed.soundOn === 'boolean' ? parsed.soundOn : true;
    const wheelLimit =
      typeof parsed.wheelLimit === 'number' && WHEEL_LIMIT_OPTIONS.includes(parsed.wheelLimit)
        ? parsed.wheelLimit
        : 24;
    return { unit, soundOn, wheelLimit };
  } catch {
    return fallback;
  }
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function radiusToKm(value: number, unit: RadiusUnit): number {
  return unit === 'km' ? value : value * 1.609344;
}

function kmToRadiusValue(km: number, unit: RadiusUnit): number {
  return round3(unit === 'km' ? km : km * 0.621371);
}

interface FetchedQuery {
  lat: number;
  lon: number;
  label: string;
  radiusKm: number;
  timezone: string;
  countryCode?: string;
  checkedAt: Date;
  isDemo: boolean;
}

export default function App() {
  const prefsRef = useRef<Prefs | null>(null);
  if (prefsRef.current === null) prefsRef.current = loadPrefs();
  const initialPrefs = prefsRef.current;
  const initialRadiusValue = kmToRadiusValue(DEFAULT_RADIUS_KM, initialPrefs.unit);
  const initialRadiusKm = radiusToKm(initialRadiusValue, initialPrefs.unit);

  const [unit, setUnit] = useState<RadiusUnit>(initialPrefs.unit);
  const [radiusValue, setRadiusValue] = useState<number>(initialRadiusValue);
  const [locationText, setLocationText] = useState(DEFAULT_LOCATION.label);
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(DEFAULT_LOCATION);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [wheelLimit, setWheelLimit] = useState<number>(initialPrefs.wheelLimit);
  const [soundOn, setSoundOn] = useState<boolean>(initialPrefs.soundOn);

  const [allPlaces, setAllPlaces] = useState<Place[]>([]);
  const [fetchedQuery, setFetchedQuery] = useState<FetchedQuery | null>(null);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [shuffleNonce, setShuffleNonce] = useState(0);
  const [clockNow, setClockNow] = useState(() => new Date());

  const wheelRef = useRef<WheelHandle | null>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const pendingRespinRef = useRef(false);
  const didInitRef = useRef(false);
  const mountedRef = useRef(true);
  const soundOnRef = useRef(soundOn);
  const unitRef = useRef(unit);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const tickToggleRef = useRef(false);
  soundOnRef.current = soundOn;
  unitRef.current = unit;

  const radiusKm = radiusToKm(radiusValue, unit);

  const timezone = fetchedQuery?.timezone ?? getTimezone(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon);

  const baseMatches = useMemo(() => filterPlaces(allPlaces, filters), [allPlaces, filters]);
  const effectiveMatches = useMemo(
    () => baseMatches.filter((place) => !excludedIds.includes(place.id)),
    [baseMatches, excludedIds],
  );
  // `shuffleNonce` intentionally participates so "Reshuffle" draws a new sample/order.
  const wheelPlaces = useMemo(
    () => pickWheelPlaces(effectiveMatches, wheelLimit),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveMatches, wheelLimit, shuffleNonce],
  );
  const winner = winnerIndex !== null ? (wheelPlaces[winnerIndex] ?? null) : null;

  const hasFetched = fetchedQuery !== null;
  const queryDirty = hasFetched
    ? !selectedLocation ||
      Math.abs(fetchedQuery.lat - selectedLocation.lat) > 1e-5 ||
      Math.abs(fetchedQuery.lon - selectedLocation.lon) > 1e-5 ||
      Math.abs(fetchedQuery.radiusKm - radiusKm) > 0.001
    : false;

  const savePrefs = useCallback((next: Partial<Prefs>) => {
    try {
      const current = loadPrefs();
      localStorage.setItem(PREFS_KEY, JSON.stringify({ ...current, ...next }));
    } catch {
      // Storage is optional; ignore private-mode failures.
    }
  }, []);

  // Keep the local clock in the hero fresh.
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeRequestRef.current?.abort();
      void audioCtxRef.current?.close().catch(() => undefined);
    };
  }, []);

  const runSearch = useCallback(
    async (location: LocationResult, targetRadiusKm: number, options?: { fallbackToDemo?: boolean }) => {
      activeRequestRef.current?.abort();
      const controller = new AbortController();
      activeRequestRef.current = controller;
      setLoading(true);
      setFormError(null);
      setSearchError(null);
      setHoveredIndex(null);

      try {
        const now = new Date();
        let places: Place[];
        let demo = false;
        let effectiveRadiusKm = targetRadiusKm;
        try {
          const result = await loadPlacesNear(
            location.lat,
            location.lon,
            targetRadiusKm,
            controller.signal,
            now,
            location.countryCode,
          );
          places = result.places;
        } catch (error) {
          if (controller.signal.aborted) return;
          if (!options?.fallbackToDemo) throw error;
          demo = true;
          // Make sure the sample wheel is useful even when the live search radius
          // is tiny (e.g. the 333 m default): widen the sample radius to 1.5 km.
          effectiveRadiusKm = Math.max(targetRadiusKm, DEMO_FALLBACK_MIN_RADIUS_KM);
          places = createDemoPlaces(now).filter((place) => place.distanceKm <= effectiveRadiusKm + 0.05);
        }
        if (controller.signal.aborted) return;

        setAllPlaces(places);
        setFetchedQuery({
          lat: location.lat,
          lon: location.lon,
          label: location.label,
          radiusKm: effectiveRadiusKm,
          timezone: getTimezone(location.lat, location.lon),
          countryCode: demo ? DEFAULT_LOCATION.countryCode : location.countryCode,
          checkedAt: now,
          isDemo: demo,
        });
        setExcludedIds([]);
        setWinnerIndex(null);
        setShuffleNonce((nonce) => nonce + 1);
        setDemoNotice(
          demo
            ? "The live restaurant map couldn't be reached, so we loaded a sample Ottawa wheel so you can still spin. Live data will return when the map does."
            : null,
        );
        if (demo) {
          setLocationText(DEFAULT_LOCATION.label);
          setSelectedLocation(DEFAULT_LOCATION);
          setRadiusValue(kmToRadiusValue(effectiveRadiusKm, unitRef.current));
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setSearchError(
          error instanceof Error
            ? error.message
            : 'Something went wrong while searching for restaurants. Please try again.',
        );
      } finally {
        if (activeRequestRef.current === controller) {
          activeRequestRef.current = null;
          if (mountedRef.current) setLoading(false);
        }
      }
    },
    [],
  );

  // First visit: auto-load the default city so the wheel is ready to spin.
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    void runSearch(DEFAULT_LOCATION, initialRadiusKm, { fallbackToDemo: true });
  }, [initialRadiusKm, runSearch]);

  const handleLocationTextChange = (value: string) => {
    setLocationText(value);
    setFormError(null);
    if (selectedLocation && value.trim() !== selectedLocation.label) setSelectedLocation(null);
  };

  const handleSelectLocation = (location: LocationResult) => {
    if (isSpinning) return;
    setSelectedLocation(location);
    setLocationText(location.label);
    setFormError(null);
    setSearchError(null);
    void runSearch(location, radiusKm);
  };

  const handleUseMyLocation = () => {
    if (locating || isSpinning) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFormError("Your browser doesn't support location access. Type a city or address instead.");
      return;
    }
    setLocating(true);
    setFormError(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const location = await reverseLocation(latitude, longitude);
        if (!mountedRef.current) return;
        setSelectedLocation(location);
        setLocationText(location.label);
        setLocating(false);
        setSearchError(null);
        void runSearch(location, radiusKm);
      },
      (error) => {
        if (!mountedRef.current) return;
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setFormError('Location permission was denied. Type a city, neighborhood, or address instead.');
        } else if (error.code === error.TIMEOUT) {
          setFormError("We couldn't get your location in time. Try again or type it in instead.");
        } else {
          setFormError("We couldn't determine your location. Type a city or address instead.");
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const handleSubmit = async () => {
    if (loading || resolving || isSpinning) return;
    const query = locationText.trim();
    if (!query) {
      setFormError('Enter a city, neighborhood, address, or coordinates first.');
      return;
    }
    setFormError(null);

    let location = selectedLocation;
    if (!location || query !== location.label) {
      setResolving(true);
      try {
        location = await geocodeFirst(query);
      } catch (error) {
        if (!mountedRef.current) return;
        setFormError(
          error instanceof GeocodeError || error instanceof Error
            ? error.message
            : "We couldn't find that place. Try a city, neighborhood, or full address.",
        );
        setResolving(false);
        return;
      }
      if (!mountedRef.current) return;
      setSelectedLocation(location);
      setLocationText(location.label);
      setResolving(false);
    }
    setSearchError(null);
    await runSearch(location, radiusKm);
  };

  const focusWheel = () => {
    wheelRef.current?.spin();
  };

  const handleSpinStart = () => {
    setIsSpinning(true);
    setWinnerIndex(null);
    setHoveredIndex(null);
  };

  const celebrate = () => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = document.querySelector('.wheel-canvas-wrap')?.getBoundingClientRect();
    const origin = rect
      ? {
          x: Math.min(0.9, Math.max(0.1, (rect.left + rect.width / 2) / window.innerWidth)),
          y: Math.min(0.85, Math.max(0.15, (rect.top + rect.height * 0.35) / window.innerHeight)),
        }
      : { x: 0.5, y: 0.4 };
    const colors = ['#F25A38', '#F6B93B', '#2A9D8F', '#E76F8A', '#FFF8EA', '#3D5A80', '#9BC17A'];
    void confetti({
      particleCount: 110,
      spread: 78,
      startVelocity: 42,
      origin,
      colors,
      disableForReducedMotion: true,
      zIndex: 2000,
      scalar: 0.95,
    });
    window.setTimeout(() => {
      void confetti({
        particleCount: 55,
        spread: 110,
        startVelocity: 28,
        origin: { x: Math.max(0.08, origin.x - 0.16), y: origin.y + 0.08 },
        colors,
        disableForReducedMotion: true,
        zIndex: 2000,
        scalar: 0.8,
      });
      void confetti({
        particleCount: 55,
        spread: 110,
        startVelocity: 28,
        origin: { x: Math.min(0.92, origin.x + 0.16), y: origin.y + 0.08 },
        colors,
        disableForReducedMotion: true,
        zIndex: 2000,
        scalar: 0.8,
      });
    }, 160);
  };

  const handleSpinEnd = (index: number) => {
    setIsSpinning(false);
    setWinnerIndex(index);
    setHoveredIndex(null);
    celebrate();
  };

  const handleTick = useCallback(() => {
    if (!soundOnRef.current) return;
    try {
      if (!audioCtxRef.current) {
        const Ctor = window.AudioContext;
        if (!Ctor) return;
        audioCtxRef.current = new Ctor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      tickToggleRef.current = !tickToggleRef.current;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(tickToggleRef.current ? 720 : 560, ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.038);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.045);
    } catch {
      // Audio is a nice-to-have; ignore failures.
    }
  }, []);

  const resetAfterFilterChange = () => {
    setExcludedIds([]);
    setWinnerIndex(null);
    setHoveredIndex(null);
  };

  const handleFiltersChange = (next: Filters) => {
    if (isSpinning) return;
    setFilters(next);
    resetAfterFilterChange();
  };

  const handleClearFilters = () => {
    if (isSpinning) return;
    setFilters(DEFAULT_FILTERS);
    resetAfterFilterChange();
  };

  const handleWheelLimitChange = (limit: number) => {
    if (isSpinning || loading) return;
    setWheelLimit(limit);
    setWinnerIndex(null);
    setHoveredIndex(null);
    setExcludedIds([]);
    setShuffleNonce((nonce) => nonce + 1);
    savePrefs({ wheelLimit: limit });
  };

  const handleReshuffle = () => {
    if (isSpinning || loading) return;
    setWinnerIndex(null);
    setHoveredIndex(null);
    setExcludedIds([]);
    setShuffleNonce((nonce) => nonce + 1);
  };

  const handleRemoveWinner = (respin: boolean) => {
    if (isSpinning || loading || !winner) return;
    const removingId = winner.id;
    const remainingCount = wheelPlaces.length - 1;
    setExcludedIds((ids) => (ids.includes(removingId) ? ids : [...ids, removingId]));
    setWinnerIndex(null);
    setHoveredIndex(null);
    if (respin && remainingCount > 0) pendingRespinRef.current = true;
  };

  // After "Remove & re-spin", wait for the new wheel list to render, then spin.
  useEffect(() => {
    if (!pendingRespinRef.current || isSpinning) return;
    if (wheelPlaces.length === 0) {
      pendingRespinRef.current = false;
      return;
    }
    const frame = requestAnimationFrame(() => {
      if (!pendingRespinRef.current) return;
      pendingRespinRef.current = false;
      wheelRef.current?.spin();
    });
    return () => cancelAnimationFrame(frame);
  }, [wheelPlaces, isSpinning, loading]);

  const handleRemovePlace = (id: string) => {
    if (isSpinning || loading) return;
    if (wheelPlaces.length <= 1) return;
    // Removing any slice reshuffles the wheel, so retire the current winner card.
    setWinnerIndex(null);
    setHoveredIndex(null);
    setExcludedIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
  };

  const handleSpinAgain = () => {
    if (isSpinning || loading || wheelPlaces.length === 0) return;
    focusWheel();
  };

  const handleToggleSound = () => {
    setSoundOn((on) => {
      const next = !on;
      savePrefs({ soundOn: next });
      return next;
    });
  };

  const handleUnitChange = (nextUnit: RadiusUnit) => {
    if (nextUnit === unit || isSpinning) return;
    const currentKm = radiusToKm(radiusValue, unit);
    const rawConverted = nextUnit === 'mi' ? currentKm * 0.621371 : currentKm;
    const converted = round3(rawConverted);
    const max = nextUnit === 'mi' ? 15 : 25;
    const clamped = Math.min(max, Math.max(0.1, converted || 0.1));
    setUnit(nextUnit);
    setRadiusValue(clamped);
    savePrefs({ unit: nextUnit });
  };

  const handleWidenRadius = () => {
    if (isSpinning || loading) return;
    const max = unit === 'km' ? 25 : 15;
    const minStep = unit === 'km' ? 0.5 : 0.25;
    const proposed = Math.max(radiusValue + minStep, radiusValue * 2);
    const nextValue = Math.min(max, Math.max(0.1, Math.ceil(proposed * 10) / 10));
    const nextKm = radiusToKm(nextValue, unit);
    setRadiusValue(nextValue);
    const target: LocationResult | null =
      selectedLocation ??
      (fetchedQuery
        ? {
            label: fetchedQuery.label,
            displayName: fetchedQuery.label,
            lat: fetchedQuery.lat,
            lon: fetchedQuery.lon,
            countryCode: fetchedQuery.countryCode,
          }
        : null);
    if (target) void runSearch(target, nextKm);
  };

  const handleHoverIndex = useCallback(
    (index: number | null) => {
      if (isSpinning) return;
      setHoveredIndex((current) => (current === index ? current : index));
    },
    [isSpinning],
  );

  const handleRetry = () => {
    void handleSubmit();
  };

  const localTime = formatLocalTime(timezone, clockNow);
  const checkedTime = fetchedQuery ? formatLocalTime(fetchedQuery.timezone, fetchedQuery.checkedAt) : null;
  const summaryParts = describeFilters(filters);
  const activeCityLabel = fetchedQuery?.label ?? selectedLocation?.label ?? 'your area';
  const primaryCtaBusy = loading || resolving;
  const sourceLabelFull =
    loading && !hasFetched ? 'Scouting spots' : fetchedQuery?.isDemo ? 'Sample wheel' : 'Live OpenStreetMap data';
  const sourceLabelShort =
    loading && !hasFetched ? 'Scouting…' : fetchedQuery?.isDemo ? 'Sample wheel' : 'Live data';

  return (
    <div className={`app${isSpinning ? ' is-spinning' : ''}`} id="top">
      <header className="site-header">
        <div className="shell header-inner">
          <a className="brand" href="#top" aria-label="Wheel of Eats home">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="38" height="38">
                <rect width="64" height="64" rx="17" fill="#174D3B" />
                <circle cx="32" cy="32" r="22" fill="#1B1A17" />
                <path d="M32 32 L32 12 A20 20 0 0 1 49.3 22 Z" fill="#F25A38" />
                <path d="M32 32 L49.3 22 A20 20 0 0 1 49.3 42 Z" fill="#F6B93B" />
                <path d="M32 32 L49.3 42 A20 20 0 0 1 32 52 Z" fill="#2A9D8F" />
                <path d="M32 32 L32 52 A20 20 0 0 1 14.7 42 Z" fill="#E76F8A" />
                <path d="M32 32 L14.7 42 A20 20 0 0 1 14.7 22 Z" fill="#3D5A80" />
                <path d="M32 32 L14.7 22 A20 20 0 0 1 32 12 Z" fill="#F2E2C4" />
                <circle cx="32" cy="32" r="6" fill="#FFF8EA" stroke="#1B1A17" strokeWidth="2.5" />
                <path d="M32 5 L27 15 L37 15 Z" fill="#F6B93B" stroke="#1B1A17" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="brand-text">
              Wheel <span>of Eats</span>
            </span>
          </a>

          <div className="header-right">
            <span className={`source-chip${fetchedQuery?.isDemo ? ' is-demo' : ''}`} title="Restaurant data comes from OpenStreetMap contributors">
              <span className="source-dot" aria-hidden="true" />
              <span className="source-label-full">{sourceLabelFull}</span>
              <span className="source-label-short">{sourceLabelShort}</span>
            </span>
            <a className="header-link" href="#how-it-works">
              How it works
            </a>
          </div>
        </div>
      </header>

      <main className="shell">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-line" aria-hidden="true" /> Restaurant roulette
            </p>
            <h1>
              Stop scrolling.
              <br />
              <span className="hero-highlight">Start spinning.</span>
            </h1>
            <p className="hero-sub">
              Tell us where you are and what you&apos;re craving. We&apos;ll gather every open spot nearby and let fate
              pick your next bite.
            </p>
          </div>

          <aside className="hero-ticket" aria-label="Current shortlist summary">
            <div className="ticket-top">
              <span>Tonight&apos;s shortlist</span>
              <span className="ticket-time">
                <Clock size={13} aria-hidden="true" /> {localTime} local
              </span>
            </div>
            <div className="ticket-number">{loading && !hasFetched ? '···' : effectiveMatches.length}</div>
            <p className="ticket-caption">
              {loading && !hasFetched
                ? 'scouting open spots'
                : `${effectiveMatches.length === 1 ? 'match' : 'matches'} near ${activeCityLabel}`}
            </p>
            <div className="ticket-footer">
              <span className="ticket-pill">
                <Sparkles size={12} aria-hidden="true" /> {wheelPlaces.length} on the wheel
              </span>
              <span>{activeCityLabel} time</span>
            </div>
          </aside>
        </section>

        <div className="finder-shell" inert={isSpinning ? true : undefined}>
          <FinderPanel
            locationText={locationText}
            onLocationTextChange={handleLocationTextChange}
            selectedLocation={selectedLocation}
            onSelectLocation={handleSelectLocation}
            onUseMyLocation={handleUseMyLocation}
            locating={locating}
            radiusValue={radiusValue}
            unit={unit}
            onRadiusValueChange={(value) => {
              setRadiusValue(value);
              setFormError(null);
            }}
            onUnitChange={handleUnitChange}
            radiusKm={radiusKm}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onClearFilters={handleClearFilters}
            onSubmit={() => void handleSubmit()}
            searching={primaryCtaBusy}
            hasFetched={hasFetched}
            queryDirty={queryDirty}
            locationError={formError}
          />
        </div>

        {demoNotice && (
          <div className="notice-banner demo-banner" role="status">
            <span className="notice-badge">Sample wheel</span>
            <p>{demoNotice}</p>
            <button type="button" className="notice-button" onClick={handleRetry} disabled={primaryCtaBusy}>
              <RefreshCw size={14} aria-hidden="true" /> Try live search
            </button>
          </div>
        )}

        {searchError && (
          <div className="notice-banner error-banner" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <p>{searchError}</p>
            <button type="button" className="notice-button" onClick={handleRetry} disabled={primaryCtaBusy}>
              <RefreshCw size={14} aria-hidden="true" /> Retry
            </button>
            <button
              type="button"
              className="notice-dismiss"
              aria-label="Dismiss error"
              onClick={() => setSearchError(null)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {hasFetched && fetchedQuery && (
          <div className="result-strip" aria-live="polite">
            <div className="result-strip-main">
              <span className="result-count">
                <strong>{effectiveMatches.length}</strong> {effectiveMatches.length === 1 ? 'spot' : 'spots'}
              </span>
              <span className="strip-rule" aria-hidden="true" />
              <span className="result-summary">
                {summaryParts.join(' · ')} · within {formatRadius(fetchedQuery.radiusKm, unit)} of {fetchedQuery.label}
              </span>
            </div>
            <span className="result-checked">
              <Clock size={14} aria-hidden="true" /> Open status checked at {checkedTime} local time
            </span>
          </div>
        )}

        <div className="main-grid">
          <WheelStage
            wheelRef={wheelRef}
            wheelPlaces={wheelPlaces}
            totalMatches={effectiveMatches.length}
            wheelLimit={wheelLimit}
            onWheelLimitChange={handleWheelLimitChange}
            loading={loading}
            spinning={isSpinning}
            winner={winner}
            winnerIndex={winnerIndex}
            hoveredIndex={hoveredIndex}
            onHoverIndex={handleHoverIndex}
            onSpinStart={handleSpinStart}
            onSpinEnd={handleSpinEnd}
            onTick={handleTick}
            soundOn={soundOn}
            onToggleSound={handleToggleSound}
            onSpinAgain={handleSpinAgain}
            onRemoveWinner={handleRemoveWinner}
            onReshuffle={handleReshuffle}
            unit={unit}
            hasFetched={hasFetched}
            activeCuisines={filters.cuisines}
          />

          <aside className="side-column">
            <MapPanel
              center={{
                lat: fetchedQuery?.lat ?? selectedLocation?.lat ?? DEFAULT_LOCATION.lat,
                lon: fetchedQuery?.lon ?? selectedLocation?.lon ?? DEFAULT_LOCATION.lon,
                label: fetchedQuery?.label ?? activeCityLabel,
              }}
              radiusKm={fetchedQuery?.radiusKm ?? radiusKm}
              places={wheelPlaces}
              winnerIndex={winnerIndex}
              hoveredIndex={hoveredIndex}
              onHoverIndex={handleHoverIndex}
              unit={unit}
              loading={loading}
            />
            <PlaceList
              places={wheelPlaces}
              totalMatches={effectiveMatches.length}
              winnerIndex={winnerIndex}
              hoveredIndex={hoveredIndex}
              onHoverIndex={handleHoverIndex}
              onRemove={handleRemovePlace}
              onResetFilters={handleClearFilters}
              onWidenRadius={handleWidenRadius}
              loading={loading}
              spinning={isSpinning}
              hasFetched={hasFetched}
              unit={unit}
              cityLabel={activeCityLabel}
              activeCuisines={filters.cuisines}
            />
          </aside>
        </div>

        <section className="steps" id="how-it-works" aria-label="How Wheel of Eats works">
          <div className="steps-intro">
            <p className="eyebrow">
              <span className="eyebrow-line" aria-hidden="true" /> Zero indecision
            </p>
            <h2>Three steps to dinner.</h2>
          </div>
          <ol className="steps-grid">
            <li className="step-card">
              <span className="step-number">01</span>
              <span className="step-icon">
                <MapPin size={22} aria-hidden="true" />
              </span>
              <h3>Drop a pin</h3>
              <p>Search any city, neighborhood, or address — or use your current location. Set how far you&apos;ll roam.</p>
            </li>
            <li className="step-card step-card-accent">
              <span className="step-number">02</span>
              <span className="step-icon">
                <SlidersHorizontal size={22} aria-hidden="true" />
              </span>
              <h3>Stack your filters</h3>
              <p>Pick cuisines, diets, and must-haves. We pull live spots from OpenStreetMap and check who&apos;s open right now.</p>
            </li>
            <li className="step-card">
              <span className="step-number">03</span>
              <span className="step-icon">
                <Dices size={22} aria-hidden="true" />
              </span>
              <h3>Give it a spin</h3>
              <p>Every spot on the wheel has equal odds. Whatever the pointer lands on is dinner — no take-backs.</p>
            </li>
          </ol>
        </section>
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <div className="footer-brand">
            <span className="footer-mark" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="28" height="28">
                <rect width="64" height="64" rx="17" fill="#174D3B" />
                <circle cx="32" cy="32" r="22" fill="#1B1A17" />
                <path d="M32 32 L32 12 A20 20 0 0 1 49.3 22 Z" fill="#F25A38" />
                <path d="M32 32 L49.3 22 A20 20 0 0 1 49.3 42 Z" fill="#F6B93B" />
                <path d="M32 32 L49.3 42 A20 20 0 0 1 32 52 Z" fill="#2A9D8F" />
                <path d="M32 32 L32 52 A20 20 0 0 1 14.7 42 Z" fill="#E76F8A" />
                <path d="M32 32 L14.7 42 A20 20 0 0 1 14.7 22 Z" fill="#3D5A80" />
                <path d="M32 32 L14.7 22 A20 20 0 0 1 32 12 Z" fill="#F2E2C4" />
                <circle cx="32" cy="32" r="6" fill="#FFF8EA" stroke="#1B1A17" strokeWidth="2.5" />
              </svg>
            </span>
            <span>Wheel of Eats</span>
          </div>
          <p className="footer-copy">
            Made for the perpetually indecisive. Map data ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              OpenStreetMap
            </a>{' '}
            contributors · Geocoding by Nominatim.
          </p>
          <p className="footer-note">
            Hours come from public OSM tags and can be out of date. If a place has no listed hours, we mark it as
            unconfirmed — call ahead for holiday hours.
          </p>
        </div>
      </footer>
    </div>
  );
}
