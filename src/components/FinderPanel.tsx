import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Dices,
  Info,
  LoaderCircle,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { CategoryKey, DietKey, FeatureKey, Filters, LocationResult } from '../types';
import {
  CATEGORY_META,
  CUISINE_GROUPS,
  DIET_META,
  FEATURE_META,
} from '../data/taxonomy';
import { countActiveFilters, toggleValue } from '../lib/filters';
import { formatRadius } from '../lib/format';
import { LocationInput } from './LocationInput';

const MIN_RADIUS = 0.1;
const RADIUS_STEP = 0.1;

function roundRadius(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export type RadiusUnit = 'km' | 'mi';

interface FinderPanelProps {
  locationText: string;
  onLocationTextChange: (value: string) => void;
  selectedLocation: LocationResult | null;
  onSelectLocation: (location: LocationResult) => void;
  onUseMyLocation: () => void;
  locating: boolean;
  radiusValue: number;
  unit: RadiusUnit;
  onRadiusValueChange: (value: number) => void;
  onUnitChange: (unit: RadiusUnit) => void;
  radiusKm: number;
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  onClearFilters: () => void;
  onSubmit: () => void;
  searching: boolean;
  hasFetched: boolean;
  queryDirty: boolean;
  locationError: string | null;
}

const PRIMARY_CUISINES = CUISINE_GROUPS.filter((group) => group.primary);
const EXTRA_CUISINES = CUISINE_GROUPS.filter((group) => !group.primary);

function Chip({
  selected,
  onClick,
  children,
  title,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  title?: string;
}) {
  return (
    <button
      type="button"
      className={`chip${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onClick}
      title={title}
    >
      {children}
    </button>
  );
}

export function FinderPanel({
  locationText,
  onLocationTextChange,
  selectedLocation,
  onSelectLocation,
  onUseMyLocation,
  locating,
  radiusValue,
  unit,
  onRadiusValueChange,
  onUnitChange,
  radiusKm,
  filters,
  onFiltersChange,
  onClearFilters,
  onSubmit,
  searching,
  hasFetched,
  queryDirty,
  locationError,
}: FinderPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const minRadius = MIN_RADIUS;
  const maxRadius = unit === 'km' ? 25 : 15;
  const activeCount = countActiveFilters(filters);
  const clampRadius = (value: number) => roundRadius(Math.min(maxRadius, Math.max(minRadius, value)));
  const currentRadius = clampRadius(radiusValue);
  const [radiusDraft, setRadiusDraft] = useState(() => String(currentRadius));

  // Keep the editable number in sync when the slider, stepper, or unit changes it.
  useEffect(() => {
    setRadiusDraft(String(clampRadius(radiusValue)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radiusValue, unit]);

  const handleDraftChange = (raw: string) => {
    setRadiusDraft(raw);
    if (raw.trim() === '') return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= minRadius && parsed <= maxRadius) {
      onRadiusValueChange(roundRadius(parsed));
    }
  };

  const commitDraft = () => {
    const parsed = Number(radiusDraft);
    const next =
      radiusDraft.trim() !== '' && Number.isFinite(parsed) ? clampRadius(parsed) : currentRadius;
    setRadiusDraft(String(next));
    if (Math.abs(next - radiusValue) > 1e-9) onRadiusValueChange(next);
  };

  const stepRadius = (direction: 1 | -1) => {
    const next = clampRadius(currentRadius + direction * RADIUS_STEP);
    onRadiusValueChange(next);
    setRadiusDraft(String(next));
  };

  const update = (patch: Partial<Filters>) => onFiltersChange({ ...filters, ...patch });

  const toggleCategory = (key: CategoryKey) => update({ categories: toggleValue(filters.categories, key) });
  const toggleCuisine = (key: string) => update({ cuisines: toggleValue(filters.cuisines, key) });
  const toggleDiet = (key: DietKey) => update({ diets: toggleValue(filters.diets, key) });
  const toggleFeature = (key: FeatureKey) => update({ features: toggleValue(filters.features, key) });

  const advancedActiveCount =
    filters.categories.length +
    filters.diets.length +
    filters.features.length +
    filters.cuisines.filter((key) => !PRIMARY_CUISINES.some((group) => group.key === key)).length;

  const isFilterDefault =
    filters.openNow &&
    filters.includeUnknownHours &&
    filters.categories.length === 0 &&
    filters.cuisines.length === 0 &&
    filters.diets.length === 0 &&
    filters.features.length === 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  const collapsedAdvancedChips: { key: string; label: string; remove: () => void }[] = [
    ...filters.cuisines
      .filter((key) => !PRIMARY_CUISINES.some((group) => group.key === key))
      .map((key) => ({
        key: `cuisine-${key}`,
        label: CUISINE_GROUPS.find((group) => group.key === key)?.label ?? key,
        remove: () => toggleCuisine(key),
      })),
    ...filters.categories.map((key) => ({
      key: `cat-${key}`,
      label: CATEGORY_META.find((meta) => meta.key === key)?.label ?? key,
      remove: () => toggleCategory(key),
    })),
    ...filters.diets.map((key) => ({
      key: `diet-${key}`,
      label: DIET_META.find((meta) => meta.key === key)?.label ?? key,
      remove: () => toggleDiet(key),
    })),
    ...filters.features.map((key) => ({
      key: `feat-${key}`,
      label: FEATURE_META.find((meta) => meta.key === key)?.label ?? key,
      remove: () => toggleFeature(key),
    })),
  ];

  return (
    <form className="finder-card" onSubmit={handleSubmit} aria-label="Find restaurants" noValidate>
      <div className="finder-top">
        <LocationInput
          value={locationText}
          onChange={onLocationTextChange}
          selected={selectedLocation}
          onSelect={onSelectLocation}
          onUseMyLocation={onUseMyLocation}
          locating={locating}
          hasError={Boolean(locationError)}
        />

        <div className="radius-field">
          <div className="field-label-row">
            <span className="field-label">
              Radius <span className="radius-readout">{formatRadius(radiusKm, 'km')}</span>
            </span>
            <div className="unit-toggle" role="group" aria-label="Distance unit">
              {(['km', 'mi'] as RadiusUnit[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={unit === option ? 'is-active' : ''}
                  aria-pressed={unit === option}
                  onClick={() => onUnitChange(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <div className="radius-control">
            <input
              type="range"
              className="radius-slider"
              min={minRadius}
              max={maxRadius}
              step={RADIUS_STEP}
              value={currentRadius}
              aria-label={`Search radius in ${unit === 'km' ? 'kilometers' : 'miles'}`}
              aria-valuetext={formatRadius(currentRadius, unit)}
              onChange={(event) => onRadiusValueChange(Number(event.target.value))}
              style={
                {
                  '--range-progress': `${((currentRadius - minRadius) / (maxRadius - minRadius)) * 100}%`,
                } as CSSProperties
              }
            />

            <div className="radius-number">
              <button
                type="button"
                className="radius-step"
                aria-label={`Decrease radius by ${RADIUS_STEP} ${unit}`}
                title={`−${RADIUS_STEP} ${unit}`}
                disabled={currentRadius <= minRadius + 1e-9}
                onClick={() => stepRadius(-1)}
              >
                −
              </button>
              <input
                type="number"
                className="radius-number-input"
                inputMode="decimal"
                min={minRadius}
                max={maxRadius}
                step="any"
                value={radiusDraft}
                aria-label={`Exact search radius in ${unit === 'km' ? 'kilometers' : 'miles'}`}
                title={`Type an exact radius (up to 3 decimals) or use ± for ${RADIUS_STEP} ${unit} steps`}
                onChange={(event) => handleDraftChange(event.target.value)}
                onBlur={commitDraft}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commitDraft();
                    event.currentTarget.blur();
                  } else if (event.key === 'Escape') {
                    setRadiusDraft(String(currentRadius));
                    event.currentTarget.blur();
                  }
                }}
              />
              <span className="radius-number-unit">{unit}</span>
              <button
                type="button"
                className="radius-step"
                aria-label={`Increase radius by ${RADIUS_STEP} ${unit}`}
                title={`+${RADIUS_STEP} ${unit}`}
                disabled={currentRadius >= maxRadius - 1e-9}
                onClick={() => stepRadius(1)}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <button type="submit" className={`find-button${queryDirty ? ' is-dirty' : ''}`} disabled={searching}>
          {searching ? (
            <LoaderCircle className="spin" size={19} aria-hidden="true" />
          ) : queryDirty || hasFetched ? (
            <RefreshCw size={18} aria-hidden="true" />
          ) : (
            <Dices size={19} aria-hidden="true" />
          )}
          <span>
            {searching
              ? 'Searching…'
              : queryDirty
                ? 'Update search'
                : hasFetched
                  ? 'Refresh wheel'
                  : 'Load my wheel'}
          </span>
        </button>
      </div>

      {locationError && (
        <p className="finder-error" role="alert">
          <CircleAlert size={16} aria-hidden="true" /> {locationError}
        </p>
      )}

      <div className="filter-top">
        <div className="filter-heading">
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>Filters</span>
          <span className="filter-count" title="Active filters">
            {activeCount}
          </span>
        </div>

        <div className="when-toggle" role="group" aria-label="Opening hours filter">
          <button
            type="button"
            className={filters.openNow ? 'is-active' : ''}
            aria-pressed={filters.openNow}
            onClick={() => update({ openNow: true })}
          >
            Open now
          </button>
          <button
            type="button"
            className={!filters.openNow ? 'is-active' : ''}
            aria-pressed={!filters.openNow}
            onClick={() => update({ openNow: false, includeUnknownHours: false })}
          >
            Any time
          </button>
        </div>

        {filters.openNow && (
          <label
            className="inline-check"
            title="OpenStreetMap doesn't list hours for every restaurant. Keep this checked to include those spots, clearly marked as unconfirmed."
          >
            <input
              type="checkbox"
              checked={filters.includeUnknownHours}
              onChange={(event) => update({ includeUnknownHours: event.target.checked })}
            />
            <span className="inline-check-box" aria-hidden="true" />
            <span>Include unlisted hours</span>
            <Info size={14} aria-hidden="true" />
          </label>
        )}

        <button
          type="button"
          className="clear-filters"
          onClick={() => {
            onClearFilters();
            setAdvancedOpen(false);
          }}
          disabled={isFilterDefault}
        >
          Clear all
        </button>
      </div>

      <div className="filter-row">
        <span className="row-label">Craving</span>
        <div className="chips">
          <Chip selected={filters.cuisines.length === 0} onClick={() => update({ cuisines: [] })}>
            Anything
          </Chip>
          {PRIMARY_CUISINES.map((group) => (
            <Chip key={group.key} selected={filters.cuisines.includes(group.key)} onClick={() => toggleCuisine(group.key)}>
              {group.label}
            </Chip>
          ))}
          <button
            type="button"
            className={`chip chip-more${advancedOpen ? ' is-open' : ''}`}
            aria-expanded={advancedOpen}
            aria-controls="advanced-filters"
            onClick={() => setAdvancedOpen((open) => !open)}
          >
            {advancedOpen ? 'Fewer filters' : 'More filters'}
            {!advancedOpen && advancedActiveCount > 0 && <span className="chip-count">{advancedActiveCount}</span>}
            {advancedOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {!advancedOpen && collapsedAdvancedChips.length > 0 && (
        <div className="filter-row active-extra-row">
          <span className="row-label">More</span>
          <div className="chips">
            {collapsedAdvancedChips.map((item) => (
              <button key={item.key} type="button" className="chip chip-removable is-selected" onClick={item.remove}>
                {item.label}
                <X size={13} aria-hidden="true" />
                <span className="sr-only">Remove filter</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {advancedOpen && (
        <div className="advanced-filters" id="advanced-filters">
          <div className="filter-row">
            <span className="row-label">More cuisines</span>
            <div className="chips">
              {EXTRA_CUISINES.map((group) => (
                <Chip key={group.key} selected={filters.cuisines.includes(group.key)} onClick={() => toggleCuisine(group.key)}>
                  {group.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="filter-row">
            <span className="row-label">Place type</span>
            <div className="chips">
              <Chip selected={filters.categories.length === 0} onClick={() => update({ categories: [] })}>
                All types
              </Chip>
              {CATEGORY_META.map((meta) => (
                <Chip key={meta.key} selected={filters.categories.includes(meta.key)} onClick={() => toggleCategory(meta.key)}>
                  {meta.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="filter-row">
            <span className="row-label">Diet</span>
            <div className="chips">
              {DIET_META.map((meta) => (
                <Chip
                  key={meta.key}
                  selected={filters.diets.includes(meta.key)}
                  onClick={() => toggleDiet(meta.key)}
                  title={`Only places tagged ${meta.osmKey}=yes on OpenStreetMap`}
                >
                  {meta.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="filter-row">
            <span className="row-label">Must have</span>
            <div className="chips">
              {FEATURE_META.map((meta) => (
                <Chip key={meta.key} selected={filters.features.includes(meta.key)} onClick={() => toggleFeature(meta.key)} title={meta.hint}>
                  {meta.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
