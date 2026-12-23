import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Plane,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  Utensils,
} from 'lucide-react';
import type { HotelOption, PlaceRecommendation, TripPlanResponse } from '../types/trip';
import { HotelDetailModal, PlaceDetailModal } from './DetailModal';
import { SmartImage } from './SmartImage';
import { getRepresentativeHotelImage, getRepresentativePlaceFallback } from '../data/destinations';

interface ResultsDashboardProps {
  plan: TripPlanResponse;
  onGenerateAnother: () => void;
  onModifyRequirements: () => void;
}

type ResultTab = 'overview' | 'places' | 'hotels' | 'itinerary' | 'budget' | 'flights';

const PlaceCard: React.FC<{
  place: PlaceRecommendation;
  onSelect: (p: PlaceRecommendation) => void;
}> = ({ place, onSelect }) => {
  const [usingFallback, setUsingFallback] = useState(false);
  const fallbackImg = getRepresentativePlaceFallback(place.kind, place.category);
  const showRepLabel = place.image_is_placeholder || !place.image_url || usingFallback;

  return (
    <article className="group bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col print-break-avoid">
      <div className="relative aspect-[4/3] bg-gradient-to-br from-[#0B1F3A] to-[#0E4D7B] overflow-hidden">
        <SmartImage
          src={place.image_is_placeholder ? undefined : place.image_url}
          candidates={place.image_is_placeholder ? [] : place.image_urls}
          fallbackSrc={fallbackImg}
          fallbackLabel="Representative image"
          alt={place.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          containerClassName="w-full h-full relative overflow-hidden"
          onStatusChange={({ usingFallback: fb }) => setUsingFallback(fb)}
        />
        {showRepLabel && (
          <span className="absolute bottom-2.5 left-2.5 bg-[#0B1F3A]/85 backdrop-blur-xs text-white text-[10px] font-medium px-2 py-0.5 rounded">
            Representative image
          </span>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#0E9AA7]">
            {place.category} · {place.visit_duration}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#0B1F3A] leading-snug">
            {place.name}
          </h3>
          <p className="text-xs text-slate-500 inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0E4D7B]" />
            <span>{place.location}</span>
          </p>
          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">{place.description}</p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelect(place)}
            className="text-sm font-semibold text-[#0E4D7B] hover:text-[#0B1F3A] hover:underline"
          >
            View Details
          </button>
          <a
            href={place.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#0E4D7B]"
          >
            <span>Source</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </article>
  );
};

const HotelCard: React.FC<{
  hotel: HotelOption;
  index: number;
  onSelect: (h: HotelOption, idx: number) => void;
}> = ({ hotel, index, onSelect }) => {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [usingFallback, setUsingFallback] = useState(false);

  const gallery =
    hotel.gallery && hotel.gallery.length > 0
      ? hotel.gallery
      : hotel.image_url && !hotel.image_is_placeholder
      ? [{ url: hotel.image_url, label: 'Property Photo', source: hotel.image_source || 'Verified source' }]
      : [];

  const rep = getRepresentativeHotelImage(index, hotel.category);
  const activePhoto = gallery[photoIdx];
  const showRepLabel = gallery.length === 0 || usingFallback;

  return (
    <article className="group bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col print-break-avoid">
      <div className="relative aspect-[4/3] bg-gradient-to-br from-[#0B1F3A] via-[#0E4D7B] to-[#0E9AA7] overflow-hidden">
        <SmartImage
          src={activePhoto?.url}
          fallbackSrc={rep.src}
          fallbackLabel={rep.label}
          alt={`${hotel.name}${activePhoto ? ` — ${activePhoto.label}` : ''}`}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          containerClassName="w-full h-full relative overflow-hidden"
          onStatusChange={({ usingFallback: fb }) => setUsingFallback(fb)}
        />

        {gallery.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => {
                setUsingFallback(false);
                setPhotoIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
              }}
              className="no-print absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/85 hover:bg-white text-[#0B1F3A] flex items-center justify-center shadow opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => {
                setUsingFallback(false);
                setPhotoIdx((prev) => (prev + 1) % gallery.length);
              }}
              className="no-print absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/85 hover:bg-white text-[#0B1F3A] flex items-center justify-center shadow opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {showRepLabel ? (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 bg-[#0B1F3A]/85 backdrop-blur-xs text-white text-[10px] px-2.5 py-1 rounded">
            <span className="font-semibold">Representative image</span>
            <span className="text-white/80 truncate">Verify on booking site</span>
          </div>
        ) : (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span className="bg-[#0B1F3A]/80 backdrop-blur-xs text-white text-[10px] font-medium px-2 py-0.5 rounded">
              {activePhoto?.label || 'Property Photo'}
            </span>
            {gallery.length > 1 && (
              <span className="no-print bg-[#0B1F3A]/75 backdrop-blur-xs text-white text-[10px] font-mono-tabular px-2 py-0.5 rounded">
                {photoIdx + 1}/{gallery.length}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-[#0E9AA7]">{hotel.category}</span>
            <span className="text-slate-500 font-medium">
              {hotel.data_source === 'verified_live' ? 'Live source' : 'Research suggestion'}
            </span>
          </div>
          <h3 className="font-display text-xl font-semibold text-[#0B1F3A] leading-snug">
            {hotel.name}
          </h3>
          <p className="text-xs text-slate-500 inline-flex items-start gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0E4D7B] mt-0.5" />
            <span>{hotel.address}</span>
          </p>
          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">{hotel.description}</p>
          {hotel.amenities.length > 0 && (
            <p className="text-xs text-slate-500 pt-1">{hotel.amenities.slice(0, 4).join(' · ')}</p>
          )}
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-100">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <div>
              <p className="font-semibold font-mono-tabular text-[#0B1F3A]">{hotel.price_per_night}</p>
              <p className="text-xs text-slate-500 font-mono-tabular">{hotel.total_estimated_cost}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelect(hotel, index)}
              className="text-xs font-semibold text-[#0E4D7B] hover:underline whitespace-nowrap"
            >
              Details{gallery.length > 1 ? ` (${gallery.length} photos)` : ''}
            </button>
          </div>
          <a
            href={hotel.booking_url}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0E4D7B] hover:bg-[#0B3B5F] rounded-lg transition-colors"
          >
            <span>Visit Booking Website</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </article>
  );
};

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({
  plan,
  onGenerateAnother,
  onModifyRequirements,
}) => {
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const [selectedDay, setSelectedDay] = useState<'all' | number>('all');
  const [selectedPlace, setSelectedPlace] = useState<PlaceRecommendation | null>(null);
  const [selectedHotelState, setSelectedHotelState] = useState<{ hotel: HotelOption; index: number } | null>(null);

  const {
    overview,
    historical_places,
    natural_places,
    flights,
    hotels,
    itinerary,
    budget_breakdown,
    final_recommendations,
  } = plan;

  const budgetRows = [
    { label: 'Flights', amount: budget_breakdown.flights, color: 'bg-[#0B1F3A]' },
    { label: 'Hotel accommodation', amount: budget_breakdown.accommodation, color: 'bg-[#0E4D7B]' },
    { label: 'Food & dining', amount: budget_breakdown.food, color: 'bg-[#0E9AA7]' },
    { label: 'Local transportation', amount: budget_breakdown.local_transportation, color: 'bg-[#1D7FA8]' },
    { label: 'Attraction tickets', amount: budget_breakdown.attraction_tickets, color: 'bg-[#E07A3D]' },
    { label: 'Other & buffer', amount: budget_breakdown.other, color: 'bg-slate-400' },
  ];
  const maxBudgetValue = Math.max(...budgetRows.map((r) => r.amount), 1);

  const visibleDays =
    selectedDay === 'all' ? itinerary : itinerary.filter((d) => d.day_number === selectedDay);

  const tabs: { id: ResultTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'places', label: `Places (${historical_places.length + natural_places.length})` },
    { id: 'hotels', label: `Hotels (${hotels.hotels.length})` },
    { id: 'itinerary', label: `Itinerary (${itinerary.length}d)` },
    { id: 'budget', label: 'Budget' },
    { id: 'flights', label: 'Flights & Tips' },
  ];

  const renderPlaceCard = (place: PlaceRecommendation) => (
    <PlaceCard
      key={`${place.kind}-${place.name}`}
      place={place}
      onSelect={setSelectedPlace}
    />
  );

  const renderHotelCard = (hotel: HotelOption, idx: number) => (
    <HotelCard
      key={hotel.name}
      hotel={hotel}
      index={idx}
      onSelect={(h, i) => setSelectedHotelState({ hotel: h, index: i })}
    />
  );

  return (
    <div className="bg-[#F3F7FA] min-h-screen pb-16">
      {/* Destination Hero Header */}
      <section className="relative min-h-[340px] md:min-h-[420px] w-full bg-gradient-to-br from-[#0B1F3A] via-[#0E4D7B] to-[#0E9AA7] text-white overflow-hidden">
        {(overview.hero_image_url || (overview.hero_image_urls && overview.hero_image_urls.length > 0)) && (
          <SmartImage
            src={overview.hero_image_url}
            candidates={overview.hero_image_urls}
            alt={overview.destination}
            loading="eager"
            className="w-full h-full object-cover opacity-55"
            containerClassName="absolute inset-0 w-full h-full"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/90 via-[#0B1F3A]/50 to-[#0B1F3A]/30" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-12 space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onGenerateAnother}
              className="inline-flex items-center gap-2 text-sm text-white/90 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to explore</span>
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onModifyRequirements}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 rounded-md transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Modify Trip</span>
              </button>
              <button
                type="button"
                onClick={onGenerateAnother}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 rounded-md transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New Trip</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E07A3D] hover:bg-[#C86428] rounded-md transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / PDF</span>
              </button>
            </div>
          </div>

          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-medium text-[#7DD3FC] font-mono-tabular">
              {overview.origin} → {overview.destination} · {overview.departure_date} to {overview.return_date} · {overview.travellers} traveller(s)
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
              Your {overview.duration_days}-Day {overview.destination} Journey
            </h1>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">{overview.summary}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl pt-2">
            <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg px-4 py-3">
              <p className="text-xs text-slate-200">Estimated Cost</p>
              <p className="text-lg font-bold font-mono-tabular">
                {budget_breakdown.currency} {budget_breakdown.total_estimated.toLocaleString()}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg px-4 py-3">
              <p className="text-xs text-slate-200">Your Budget</p>
              <p className="text-lg font-bold font-mono-tabular">
                {budget_breakdown.currency} {budget_breakdown.budget_limit.toLocaleString()}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg px-4 py-3">
              <p className="text-xs text-slate-200">Remaining</p>
              <p
                className={`text-lg font-bold font-mono-tabular ${
                  budget_breakdown.remaining_budget >= 0 ? 'text-[#5EEAD4]' : 'text-[#FDBA74]'
                }`}
              >
                {budget_breakdown.remaining_budget >= 0 ? '' : '-'}
                {budget_breakdown.currency} {Math.abs(budget_breakdown.remaining_budget).toLocaleString()}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg px-4 py-3">
              <p className="text-xs text-slate-200">Highlights</p>
              <p className="text-lg font-bold font-mono-tabular">
                {historical_places.length + natural_places.length} places
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Interactive Tabs */}
      <div className="no-print sticky top-16 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 flex items-center gap-2 overflow-x-auto py-2.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1F3A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 pt-10 space-y-12">
        <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-3 leading-relaxed">
          {plan.verification_notice}
        </p>

        {/* OVERVIEW TAB shows highlights across everything */}
        {activeTab === 'overview' && (
          <div className="space-y-12">
            {/* Historical Highlights */}
            {historical_places.length > 0 && (
              <section className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#E07A3D]">Heritage & Culture</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F3A]">
                      Historical Places in {overview.destination}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('places')}
                    className="text-sm font-semibold text-[#0E4D7B] hover:underline whitespace-nowrap"
                  >
                    See all places
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {historical_places.slice(0, 3).map(renderPlaceCard)}
                </div>
              </section>
            )}

            {/* Natural Highlights */}
            {natural_places.length > 0 && (
              <section className="space-y-5">
                <div>
                  <p className="text-xs font-semibold text-[#0E9AA7]">Landscapes & Views</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F3A]">
                    Beautiful Places & Natural Wonders
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {natural_places.slice(0, 3).map(renderPlaceCard)}
                </div>
              </section>
            )}

            {/* Hotel Preview */}
            <section className="space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0E4D7B]">Where to Stay</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F3A]">
                    Recommended Hotels
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('hotels')}
                  className="text-sm font-semibold text-[#0E4D7B] hover:underline whitespace-nowrap"
                >
                  View all stays
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {hotels.hotels.slice(0, 3).map(renderHotelCard)}
              </div>
            </section>
          </div>
        )}

        {/* PLACES TAB */}
        {activeTab === 'places' && (
          <div className="space-y-12">
            <section className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#E07A3D]">Monuments, Temples, Museums & Heritage</p>
                <h2 className="font-display text-3xl font-semibold text-[#0B1F3A]">Historical Places</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {historical_places.map(renderPlaceCard)}
              </div>
            </section>

            <section className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#0E9AA7]">Parks, Lakes, Viewpoints & Coastlines</p>
                <h2 className="font-display text-3xl font-semibold text-[#0B1F3A]">Beautiful Places & Nature</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {natural_places.map(renderPlaceCard)}
              </div>
            </section>
          </div>
        )}

        {/* HOTELS TAB */}
        {activeTab === 'hotels' && (
          <section className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#0E4D7B]">Accommodation Options</p>
              <h2 className="font-display text-3xl font-semibold text-[#0B1F3A]">
                Stays in {overview.destination}
              </h2>
              <p className="text-sm text-slate-600 mt-2 max-w-3xl">{hotels.summary}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {hotels.hotels.map(renderHotelCard)}
            </div>
            <ul className="text-xs text-slate-500 list-disc pl-5 space-y-1">
              {hotels.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </section>
        )}

        {/* ITINERARY TAB */}
        {activeTab === 'itinerary' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#E07A3D]">Personalised Schedule</p>
                <h2 className="font-display text-3xl font-semibold text-[#0B1F3A]">Day-by-Day Itinerary</h2>
              </div>
              <div className="no-print flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDay('all')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                    selectedDay === 'all' ? 'bg-[#0E4D7B] text-white' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  All Days
                </button>
                {itinerary.map((d) => (
                  <button
                    key={d.day_number}
                    type="button"
                    onClick={() => setSelectedDay(d.day_number)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md font-mono-tabular ${
                      selectedDay === d.day_number
                        ? 'bg-[#0E4D7B] text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    Day {d.day_number}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-8">
              {visibleDays.map((day) => (
                <article
                  key={day.day_number}
                  className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6 print-break-avoid"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E9AA7] font-mono-tabular">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Day {day.day_number} · {day.date_label}</span>
                      </p>
                      <h3 className="font-display text-2xl font-semibold text-[#0B1F3A] mt-1">
                        {day.theme}
                      </h3>
                    </div>
                    <p className="text-xs font-mono-tabular text-slate-600 shrink-0">
                      Est. day spend: {budget_breakdown.currency} {day.estimated_day_cost.toLocaleString()}
                    </p>
                  </div>

                  <p className="text-sm text-slate-600 italic">{day.travel_note}</p>

                  <div className="space-y-4">
                    {day.activities.map((act, idx) => (
                      <div
                        key={`${day.day_number}-${idx}`}
                        className="flex flex-col sm:flex-row gap-4 p-4 rounded-lg bg-[#F3F7FA] border border-slate-100"
                      >
                        {act.image_url && (
                          <div className="w-full sm:w-36 aspect-[4/3] rounded-md overflow-hidden shrink-0 bg-slate-200">
                            <SmartImage
                              src={act.image_url}
                              alt={act.place_name}
                              className="w-full h-full object-cover"
                              containerClassName="w-full h-full relative overflow-hidden"
                            />
                          </div>
                        )}
                        <div className="flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#E07A3D]">
                              {act.order}. {act.time_of_day}
                            </span>
                            <span className="inline-flex items-center gap-3 text-slate-500 font-mono-tabular">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {act.duration}
                              </span>
                              <span>{act.estimated_expense}</span>
                            </span>
                          </div>
                          <h4 className="text-base font-semibold text-[#0B1F3A]">{act.place_name}</h4>
                          <p className="text-sm text-slate-600 leading-relaxed">{act.description}</p>
                          <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#0E4D7B]" /> {act.location}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {day.recommended_restaurants.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <h4 className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F3A]">
                        <Utensils className="w-4 h-4 text-[#E07A3D]" />
                        <span>Recommended dining & food experiences</span>
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {day.recommended_restaurants.map((rest, rIdx) => (
                          <div key={rIdx} className="rounded-lg border border-slate-200 p-4 text-sm space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="font-semibold text-[#0B1F3A]">{rest.name}</p>
                              <span className="text-xs text-slate-500 font-mono-tabular">{rest.price_tier}</span>
                            </div>
                            <p className="text-xs text-[#0E9AA7] font-medium">
                              {rest.cuisine} · {rest.area}
                            </p>
                            <p className="text-xs text-slate-600 leading-relaxed">{rest.note}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* BUDGET TAB */}
        {activeTab === 'budget' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold text-[#0E9AA7]">Estimated Trip Expenses</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F3A]">
                    Budget Breakdown
                  </h2>
                </div>
                <span className="text-xs font-medium text-amber-700">Estimates</span>
              </div>

              <div className="space-y-4">
                {budgetRows.map((row) => {
                  const pct = Math.min(100, Math.round((row.amount / maxBudgetValue) * 100));
                  const share = Math.round((row.amount / Math.max(budget_breakdown.total_estimated, 1)) * 100);
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-medium text-slate-700">{row.label}</span>
                        <span className="font-mono-tabular font-semibold text-[#0B1F3A]">
                          {budget_breakdown.currency} {row.amount.toLocaleString()}
                          <span className="text-xs font-normal text-slate-500 ml-2">({share}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-5 border-t border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0B1F3A]">Total estimated trip cost</span>
                  <span className="font-bold font-mono-tabular text-lg text-[#0B1F3A]">
                    {budget_breakdown.currency} {budget_breakdown.total_estimated.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Remaining budget</span>
                  <span
                    className={`font-semibold font-mono-tabular ${
                      budget_breakdown.remaining_budget >= 0 ? 'text-emerald-700' : 'text-[#C86428]'
                    }`}
                  >
                    {budget_breakdown.remaining_budget >= 0 ? '' : '-'}
                    {budget_breakdown.currency} {Math.abs(budget_breakdown.remaining_budget).toLocaleString()}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">{budget_breakdown.note}</p>
            </section>

            <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-4">
              <h3 className="font-display text-2xl font-semibold text-[#0B1F3A]">
                Budget-friendly tips
              </h3>
              <ul className="space-y-3 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
                {(budget_breakdown.budget_tips.length > 0
                  ? budget_breakdown.budget_tips
                  : final_recommendations.budget_suggestions
                ).map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {/* FLIGHTS & TIPS TAB */}
        {activeTab === 'flights' && (
          <div className="space-y-10">
            <section className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-5">
              <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2">
                  <Plane className="w-5 h-5 text-[#0E4D7B]" />
                  <h2 className="font-display text-2xl font-semibold text-[#0B1F3A]">Flight information</h2>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    flights.status === 'verified_live' ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {flights.status === 'verified_live' ? 'Verified live schedules' : 'Live schedules unavailable'}
                </span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{flights.summary}</p>

              {flights.flights.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {flights.flights.map((f, idx) => (
                    <div key={`${f.flight_number}-${idx}`} className="border border-slate-200 rounded-lg p-5 space-y-2">
                      <div className="flex justify-between items-baseline">
                        <h3 className="font-semibold text-[#0B1F3A]">{f.airline}</h3>
                        <span className="font-mono-tabular text-xs font-semibold text-[#0E4D7B]">{f.flight_number}</span>
                      </div>
                      <p className="font-mono-tabular text-sm text-slate-700">
                        {f.departure_airport} → {f.arrival_airport}
                      </p>
                      <p className="text-xs text-slate-500 font-mono-tabular">
                        Depart: {f.departure_time} · Arrive: {f.arrival_time}
                      </p>
                      <p className="text-xs text-emerald-700 font-medium">Status: {f.status}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="text-xs text-slate-500 list-disc pl-5 space-y-1">
                  {flights.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#0B1F3A]">Travel tips</h3>
                <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
                  {final_recommendations.travel_tips.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#0B1F3A]">Important considerations</h3>
                <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
                  {final_recommendations.important_considerations.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#0B1F3A]">Local highlights</h3>
                <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
                  {final_recommendations.destination_recommendations.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#0B1F3A]">Smart saving ideas</h3>
                <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
                  {final_recommendations.budget_suggestions.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </div>

      <PlaceDetailModal
        place={selectedPlace}
        onClose={() => setSelectedPlace(null)}
      />
      <HotelDetailModal
        hotel={selectedHotelState?.hotel || null}
        hotelIndex={selectedHotelState?.index || 0}
        onClose={() => setSelectedHotelState(null)}
      />
    </div>
  );
};
