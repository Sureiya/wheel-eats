import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { LoaderCircle, LocateFixed, MapPin, Search, X } from 'lucide-react';
import type { LocationResult } from '../types';
import { parseCoordinates, searchPlaces, shortPlaceLabel, toLocationResult, type NominatimPlace } from '../lib/geocode';

interface LocationInputProps {
  value: string;
  onChange: (value: string) => void;
  selected: LocationResult | null;
  onSelect: (location: LocationResult) => void;
  onUseMyLocation: () => void;
  locating: boolean;
  hasError?: boolean;
}

export function LocationInput({
  value,
  onChange,
  selected,
  onSelect,
  onUseMyLocation,
  locating,
  hasError = false,
}: LocationInputProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const [suggestions, setSuggestions] = useState<NominatimPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const matchesSelected = Boolean(selected && value.trim() === selected.label);

  useEffect(() => {
    if (matchesSelected) {
      setSuggestions([]);
      setOpen(false);
      setLoading(false);
      setHasSearched(false);
      setHighlighted(-1);
      return;
    }
    const query = value.trim();
    if (query.length < 2 || parseCoordinates(query)) {
      setSuggestions([]);
      setOpen(false);
      setLoading(false);
      setHasSearched(false);
      setLookupError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setLookupError(null);
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchPlaces(query, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setHasSearched(true);
        setOpen(true);
        setHighlighted(-1);
      } catch (error) {
        if (controller.signal.aborted) return;
        setSuggestions([]);
        setOpen(true);
        setHasSearched(true);
        setLookupError(error instanceof Error && error.name === 'AbortError' ? null : 'Location search is unavailable right now.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 360);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, matchesSelected]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const choose = (place: NominatimPlace) => {
    try {
      const location = toLocationResult(place);
      setOpen(false);
      setSuggestions([]);
      setHighlighted(-1);
      onSelect(location);
      inputRef.current?.blur();
    } catch {
      setLookupError('That result could not be used. Try a different search.');
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open && suggestions.length > 0) {
        setOpen(true);
        return;
      }
      setHighlighted((index) => Math.min(suggestions.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((index) => Math.max(-1, index - 1));
    } else if (event.key === 'Enter') {
      if (open && highlighted >= 0 && suggestions[highlighted]) {
        event.preventDefault();
        choose(suggestions[highlighted]);
      } else if (open && suggestions.length === 1 && !matchesSelected) {
        event.preventDefault();
        choose(suggestions[0]);
      }
    } else if (event.key === 'Escape') {
      setOpen(false);
      setHighlighted(-1);
    }
  };

  const showDropdown = open && !matchesSelected;
  const showEmpty = showDropdown && !loading && hasSearched && suggestions.length === 0;

  return (
    <div className={`location-field${hasError ? ' has-error' : ''}`} ref={rootRef}>
      <label htmlFor={inputId} className="field-label">
        Where are you?
      </label>
      <div className="location-input-wrap">
        <Search className="location-leading" size={19} aria-hidden="true" />
        <input
          ref={inputRef}
          id={inputId}
          className="location-input"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={showDropdown && highlighted >= 0 ? `${listboxId}-${highlighted}` : undefined}
          placeholder="City, neighborhood, address, or lat,lng"
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setHighlighted(-1);
          }}
          onFocus={(event) => {
            if (matchesSelected) event.currentTarget.select();
            else if (suggestions.length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {loading && <LoaderCircle className="spin location-status-icon" size={18} aria-label="Searching for places" />}
        {!loading && value && (
          <button
            type="button"
            className="icon-button location-clear"
            aria-label="Clear location"
            title="Clear location"
            onClick={() => {
              onChange('');
              setSuggestions([]);
              setOpen(false);
              inputRef.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
        <button
          type="button"
          className="icon-button location-gps"
          aria-label="Use my current location"
          title="Use my current location"
          onClick={onUseMyLocation}
          disabled={locating}
        >
          {locating ? <LoaderCircle className="spin" size={18} /> : <LocateFixed size={18} />}
        </button>
      </div>

      {showDropdown && (
        <div className="location-dropdown" role="presentation">
          {lookupError ? (
            <div className="location-message error">{lookupError}</div>
          ) : showEmpty ? (
            <div className="location-message">
              No matches. Try a city, neighborhood, or paste coordinates like <code>43.65, -79.38</code>.
            </div>
          ) : suggestions.length === 0 ? (
            <div className="location-message">
              <LoaderCircle className="spin" size={15} /> Looking for places…
            </div>
          ) : (
            <ul id={listboxId} role="listbox" aria-label="Location suggestions" className="location-options">
              {suggestions.map((place, index) => {
                const primary = shortPlaceLabel(place);
                const secondary = place.display_name;
                return (
                  <li
                    key={place.place_id}
                    id={`${listboxId}-${index}`}
                    role="option"
                    aria-selected={index === highlighted}
                    className={`location-option${index === highlighted ? ' is-highlighted' : ''}`}
                    onMouseEnter={() => setHighlighted(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(place)}
                  >
                    <span className="location-option-icon">
                      <MapPin size={16} aria-hidden="true" />
                    </span>
                    <span className="location-option-text">
                      <span className="location-option-primary">{primary}</span>
                      <span className="location-option-secondary">{secondary}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
