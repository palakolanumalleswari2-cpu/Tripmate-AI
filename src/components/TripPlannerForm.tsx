import React, { useEffect, useState } from 'react';
import { Calendar, Loader2, MapPin, PlaneTakeoff, Users, Wallet } from 'lucide-react';
import type { TripRequestPayload } from '../types/trip';

interface TripPlannerFormProps {
  initialValues?: Partial<TripRequestPayload>;
  isSubmitting: boolean;
  activeStep: number;
  errorMessage: string | null;
  onSubmit: (payload: TripRequestPayload) => void;
}

const INTEREST_OPTIONS = [
  'History',
  'Nature',
  'Food',
  'Beaches',
  'Mountains',
  'Culture',
  'Photography',
  'Shopping',
  'Relaxation',
  'Hidden Gems',
];

const LOADING_MESSAGES = [
  'Exploring flight schedules for your route...',
  'Researching historical landmarks and scenic places...',
  'Finding comfortable stays aligned with your budget...',
  'Designing your day-by-day itinerary and dining guide...',
];

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD'];

function getDefaultDates() {
  const start = new Date();
  start.setDate(start.getDate() + 28);
  const end = new Date(start);
  end.setDate(end.getDate() + 3);
  return {
    departure: start.toISOString().slice(0, 10),
    returning: end.toISOString().slice(0, 10),
  };
}

export const TripPlannerForm: React.FC<TripPlannerFormProps> = ({
  initialValues,
  isSubmitting,
  activeStep,
  errorMessage,
  onSubmit,
}) => {
  const defaults = getDefaultDates();
  const [origin, setOrigin] = useState(initialValues?.origin || 'London');
  const [destination, setDestination] = useState(initialValues?.destination || 'Kyoto, Japan');
  const [departureDate, setDepartureDate] = useState(initialValues?.departure_date || defaults.departure);
  const [returnDate, setReturnDate] = useState(initialValues?.return_date || defaults.returning);
  const [travellers, setTravellers] = useState(initialValues?.travellers || 2);
  const [budget, setBudget] = useState(initialValues?.budget || 3200);
  const [currency, setCurrency] = useState(initialValues?.currency || 'USD');
  const [preferences, setPreferences] = useState(
    initialValues?.preferences || 'Iconic heritage, peaceful morning walks, authentic local dining'
  );
  const [interests, setInterests] = useState<string[]>(
    initialValues?.interests || ['History', 'Nature', 'Food', 'Culture']
  );
  const [specialRequirements, setSpecialRequirements] = useState(initialValues?.special_requirements || '');
  const [naturalLanguageRequest, setNaturalLanguageRequest] = useState(
    initialValues?.natural_language_request || ''
  );
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialValues) return;
    if (initialValues.origin !== undefined) setOrigin(initialValues.origin);
    if (initialValues.destination !== undefined) setDestination(initialValues.destination);
    if (initialValues.departure_date !== undefined) setDepartureDate(initialValues.departure_date);
    if (initialValues.return_date !== undefined) setReturnDate(initialValues.return_date);
    if (initialValues.travellers !== undefined) setTravellers(initialValues.travellers);
    if (initialValues.budget !== undefined) setBudget(initialValues.budget);
    if (initialValues.currency !== undefined) setCurrency(initialValues.currency);
    if (initialValues.preferences !== undefined) setPreferences(initialValues.preferences);
    if (initialValues.interests !== undefined) setInterests(initialValues.interests);
    if (initialValues.special_requirements !== undefined) {
      setSpecialRequirements(initialValues.special_requirements);
      if (initialValues.special_requirements) setShowMoreOptions(true);
    }
    if (initialValues.natural_language_request !== undefined) {
      setNaturalLanguageRequest(initialValues.natural_language_request);
      if (initialValues.natural_language_request) setShowMoreOptions(true);
    }
  }, [initialValues]);

  const toggleInterest = (label: string) => {
    setInterests((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const calculatedDays = (() => {
    const dep = Date.parse(departureDate);
    const ret = Date.parse(returnDate);
    if (Number.isNaN(dep) || Number.isNaN(ret) || ret < dep) return 0;
    return Math.floor((ret - dep) / 86400000) + 1;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (origin.trim().length < 2 || destination.trim().length < 2) {
      setValidationError('Please enter both your starting city and destination.');
      return;
    }
    if (calculatedDays < 1) {
      setValidationError('Return date must be on or after the departure date.');
      return;
    }
    if (calculatedDays > 10) {
      setValidationError('Please pick a trip between 1 and 10 days for a detailed daily guide.');
      return;
    }
    if (travellers < 1 || travellers > 20) {
      setValidationError('Number of travellers must be between 1 and 20.');
      return;
    }
    if (budget < 100) {
      setValidationError('Please enter a total budget of at least 100.');
      return;
    }

    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      departure_date: departureDate,
      return_date: returnDate,
      travellers: Number(travellers),
      duration_days: calculatedDays,
      budget: Number(budget),
      currency,
      preferences: preferences.trim(),
      interests,
      special_requirements: specialRequirements.trim(),
      natural_language_request: naturalLanguageRequest.trim(),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-8 space-y-6 text-[#0B1F3A]"
      noValidate
    >
      {(validationError || errorMessage) && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {validationError || errorMessage}
        </div>
      )}

      {/* Primary Travel Search Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="space-y-1.5 lg:col-span-1">
          <label htmlFor="tp-origin" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <PlaneTakeoff className="w-3.5 h-3.5 text-[#0E9AA7]" /> From
          </label>
          <input
            id="tp-origin"
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="London"
            className="w-full px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
          />
        </div>

        <div className="space-y-1.5 lg:col-span-2">
          <label htmlFor="tp-destination" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <MapPin className="w-3.5 h-3.5 text-[#E07A3D]" /> Destination
          </label>
          <input
            id="tp-destination"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Kyoto, Rome, Banff, Agra..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
          />
        </div>

        <div className="space-y-1.5 lg:col-span-1">
          <label htmlFor="tp-dep" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Calendar className="w-3.5 h-3.5 text-[#0E4D7B]" /> Depart
          </label>
          <input
            id="tp-dep"
            type="date"
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            className="w-full px-3 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg font-mono-tabular focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
          />
        </div>

        <div className="space-y-1.5 lg:col-span-1">
          <label htmlFor="tp-ret" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Calendar className="w-3.5 h-3.5 text-[#0E4D7B]" /> Return
          </label>
          <input
            id="tp-ret"
            type="date"
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            className="w-full px-3 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg font-mono-tabular focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
          />
        </div>

        <div className="space-y-1.5 lg:col-span-1">
          <label htmlFor="tp-travellers" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Users className="w-3.5 h-3.5 text-[#0E4D7B]" /> Travellers
          </label>
          <input
            id="tp-travellers"
            type="number"
            min={1}
            max={20}
            value={travellers}
            onChange={(e) => setTravellers(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg font-mono-tabular focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
          />
        </div>
      </div>

      {/* Budget & Preferences Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="space-y-1.5 md:col-span-4">
          <label htmlFor="tp-budget" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Wallet className="w-3.5 h-3.5 text-[#0E9AA7]" /> Total Budget
          </label>
          <div className="flex gap-2">
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="px-3 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg font-mono-tabular focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              id="tp-budget"
              type="number"
              min={100}
              step={50}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg font-mono-tabular focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
            />
          </div>
        </div>

        <div className="space-y-1.5 md:col-span-5">
          <label htmlFor="tp-prefs" className="block text-xs font-semibold text-slate-700">
            Travel style & preferences
          </label>
          <input
            id="tp-prefs"
            type="text"
            value={preferences}
            onChange={(e) => setPreferences(e.target.value)}
            placeholder="Boutique stays, sunrise sightseeing, street food..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
          />
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-6 text-sm font-semibold text-white bg-gradient-to-r from-[#E07A3D] to-[#D4612E] hover:from-[#C86428] hover:to-[#B65122] disabled:opacity-65 rounded-lg shadow-md transition-all whitespace-nowrap flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Crafting Trip...</span>
              </>
            ) : (
              <span>Start Planning</span>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Interest Selector */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">Interests</span>
          <button
            type="button"
            onClick={() => setShowMoreOptions((prev) => !prev)}
            className="text-xs font-medium text-[#0E4D7B] hover:underline"
          >
            {showMoreOptions ? 'Hide special requirements' : 'Add special requirements or notes'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((item) => {
            const active = interests.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleInterest(item)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0E4D7B] border-[#0E4D7B] text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-[#0E9AA7] hover:text-[#0E4D7B]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {showMoreOptions && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div className="space-y-1.5">
            <label htmlFor="tp-special" className="block text-xs font-semibold text-slate-700">
              Special requirements
            </label>
            <input
              id="tp-special"
              type="text"
              value={specialRequirements}
              onChange={(e) => setSpecialRequirements(e.target.value)}
              placeholder="Vegetarian meals, step-free access, family-friendly pace"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tp-notes" className="block text-xs font-semibold text-slate-700">
              Describe your dream trip
            </label>
            <input
              id="tp-notes"
              type="text"
              value={naturalLanguageRequest}
              onChange={(e) => setNaturalLanguageRequest(e.target.value)}
              placeholder="Anniversary dinner, local markets, uncrowded viewpoints..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
            />
          </div>
        </div>
      )}

      {/* Traveler-Friendly Loading Indicator */}
      {isSubmitting && (
        <div className="rounded-xl bg-gradient-to-r from-[#0B1F3A] to-[#0E4D7B] text-white px-5 py-4 flex items-center gap-4">
          <Loader2 className="w-5 h-5 animate-spin text-[#5EEAD4] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {LOADING_MESSAGES[Math.min(activeStep, LOADING_MESSAGES.length - 1)]}
            </p>
            <p className="text-xs text-slate-200 mt-0.5">
              Personalising a {calculatedDays}-day guide for {destination}. This usually takes 15–30 seconds.
            </p>
          </div>
        </div>
      )}
    </form>
  );
};
