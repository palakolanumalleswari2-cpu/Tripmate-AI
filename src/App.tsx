import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Landmark,
  MapPin,
  Mountain,
  Search,
  Trash2,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { TripPlannerForm } from './components/TripPlannerForm';
import { ResultsDashboard } from './components/ResultsDashboard';
import { PlaceDetailModal } from './components/DetailModal';
import { SmartImage } from './components/SmartImage';
import {
  HERO_BANNER_IMAGE,
  HISTORICAL_PLACES,
  NATURAL_WONDERS,
  POPULAR_DESTINATIONS,
  STAY_GUIDE_NOTES,
  TRAVEL_INSPIRATION,
  type FeaturedDestination,
  type ShowcasePlace,
} from './data/destinations';
import type {
  PlaceRecommendation,
  SavedTripSummary,
  TripPlanResponse,
  TripRequestPayload,
} from './types/trip';

type AppView = 'home' | 'results' | 'my-trips';
type DestFilter = 'All' | 'Coastal' | 'Culture' | 'Nature' | 'Heritage';

function showcaseToPlace(item: ShowcasePlace): PlaceRecommendation {
  return {
    name: item.name,
    kind: item.kind,
    category: item.category,
    location: item.location,
    description: item.description,
    historical_background: item.historical_background,
    why_famous: item.why_famous,
    visitor_experience: item.visitor_experience,
    best_time_to_visit: item.best_time_to_visit,
    visit_duration: item.visit_duration,
    entry_fee_info: item.entry_fee_info,
    source_url: item.source_url,
    source_name: 'Wikipedia',
    image_url: item.image,
    image_source: 'TripMate AI Photography',
    image_is_placeholder: false,
  };
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [currentPlan, setCurrentPlan] = useState<TripPlanResponse | null>(null);
  const [prefillValues, setPrefillValues] = useState<Partial<TripRequestPayload> | undefined>(undefined);
  const [savedTrips, setSavedTrips] = useState<SavedTripSummary[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Destination search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<DestFilter>('All');

  // Place modal for homepage historical & natural cards
  const [activeShowcasePlace, setActiveShowcasePlace] = useState<PlaceRecommendation | null>(null);

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactFeedback, setContactFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const loadTrips = async () => {
    try {
      const res = await fetch('/api/trips');
      if (res.ok) {
        const data = await res.json();
        setSavedTrips(Array.isArray(data.trips) ? data.trips : []);
      }
    } catch {
      // Ignore quiet initial fetch failures
    }
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return POPULAR_DESTINATIONS.filter((d) => {
      const matchesCat = activeFilter === 'All' || d.category === activeFilter;
      const matchesText =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q) ||
        d.tagline.toLowerCase().includes(q);
      return matchesCat && matchesText;
    });
  }, [searchQuery, activeFilter]);

  const scrollToSection = (sectionId: string) => {
    if (view !== 'home') {
      setView('home');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const prefillAndScroll = (values: Partial<TripRequestPayload>) => {
    setPrefillValues(values);
    scrollToSection('planner');
  };

  const handlePlanSubmit = async (payload: TripRequestPayload) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setActiveStep(0);

    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev < 3 ? prev + 1 : prev));
    }, 3500);

    try {
      const response = await fetch('/api/plan-trip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate your travel plan. Please check your inputs.');
      }
      setCurrentPlan(data);
      setView('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      loadTrips();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to generate your travel plan right now.');
    } finally {
      window.clearInterval(timer);
      setIsSubmitting(false);
    }
  };

  const handleOpenSavedTrip = async (threadId: string) => {
    try {
      const res = await fetch(`/api/trip/${encodeURIComponent(threadId)}`);
      if (!res.ok) throw new Error('Trip could not be opened.');
      const plan: TripPlanResponse = await res.json();
      setCurrentPlan(plan);
      setView('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to open saved trip.');
    }
  };

  const handleDeleteTrip = async (threadId: string) => {
    try {
      await fetch(`/api/trip/${encodeURIComponent(threadId)}`, { method: 'DELETE' });
      setSavedTrips((prev) => prev.filter((t) => t.thread_id !== threadId));
    } catch {
      // Ignore quiet delete failures
    }
  };

  const handleSelectDestination = (dest: FeaturedDestination) => {
    prefillAndScroll({
      destination: dest.name,
      budget: dest.suggestedBudget,
      preferences: dest.preferences,
      interests: dest.interests,
    });
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim()) {
      setContactFeedback({ type: 'error', text: 'Please enter your name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setContactFeedback({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (contactMessage.trim().length < 10) {
      setContactFeedback({ type: 'error', text: 'Please share a brief message (at least 10 characters).' });
      return;
    }
    setContactFeedback({
      type: 'success',
      text: `Thank you, ${contactName.trim()}. We received your note and will be glad to help with your journey.`,
    });
    setContactName('');
    setContactEmail('');
    setContactMessage('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B1F3A]">
      <Navbar
        onNavigateHome={() => {
          setView('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateSection={scrollToSection}
        onOpenMyTrips={() => {
          loadTrips();
          setView('my-trips');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenPlanner={() => scrollToSection('planner')}
      />

      <main className="flex-1">
        {/* MY TRIPS VIEW */}
        {view === 'my-trips' && (
          <section className="max-w-7xl mx-auto px-6 py-14 space-y-10 min-h-[70vh]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
              <div>
                <p className="text-xs font-semibold text-[#0E9AA7]">Saved Journeys</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] mt-1">My Trips</h1>
                <p className="text-sm text-slate-600 mt-2">
                  Pick up right where you left off or revisit your favourite itineraries anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => scrollToSection('planner')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#E07A3D] hover:bg-[#C86428] rounded-lg transition-colors whitespace-nowrap"
              >
                Plan a New Trip
              </button>
            </div>

            {savedTrips.length === 0 ? (
              <div className="bg-[#F3F7FA] border border-slate-200 rounded-xl p-12 text-center space-y-4">
                <Compass className="w-10 h-10 text-[#0E9AA7] mx-auto" />
                <h2 className="font-display text-2xl font-semibold text-[#0B1F3A]">No trips saved yet</h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Start planning your next getaway and we’ll save the full guide, historical highlights,
                  stays, and budget here for easy access.
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection('planner')}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0E4D7B] hover:bg-[#0B3B5F] rounded-lg"
                >
                  Start Planning
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {savedTrips.map((trip) => (
                  <article
                    key={trip.thread_id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                  >
                    <div className="aspect-[16/9] bg-gradient-to-br from-[#0B1F3A] via-[#0E4D7B] to-[#0E9AA7] overflow-hidden relative">
                      {trip.hero_image_url ? (
                        <SmartImage
                          src={trip.hero_image_url}
                          alt={trip.destination}
                          className="w-full h-full object-cover"
                          containerClassName="w-full h-full relative overflow-hidden"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/80 font-display text-xl">
                          {trip.destination}
                        </div>
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#0E9AA7] font-medium font-mono-tabular">
                          {trip.duration_days} days · {trip.travellers} traveller(s)
                        </p>
                        <h3 className="font-display text-xl font-semibold text-[#0B1F3A] mt-1">
                          {trip.destination}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          From {trip.origin} · {trip.departure_date}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleOpenSavedTrip(trip.thread_id)}
                          className="text-sm font-semibold text-[#0E4D7B] hover:underline"
                        >
                          Open itinerary
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrip(trip.thread_id)}
                          aria-label={`Remove ${trip.destination} trip`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* RESULTS VIEW */}
        {view === 'results' && currentPlan && (
          <ResultsDashboard
            plan={currentPlan}
            onGenerateAnother={() => scrollToSection('planner')}
            onModifyRequirements={() => {
              setPrefillValues(currentPlan.request);
              scrollToSection('planner');
            }}
          />
        )}

        {/* HOME / DISCOVER VIEW */}
        {view === 'home' && (
          <>
            {/* HERO WITH PROMINENT INTEGRATED PLANNER */}
            <section id="home" className="relative bg-[#0B1F3A]">
              <div className="relative min-h-[520px] lg:min-h-[560px] flex items-center">
                <img
                  src={HERO_BANNER_IMAGE}
                  alt="Turquoise coastal bay at warm sunset glow"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-b from-[#0B1F3A]/55 via-[#0B1F3A]/45 to-[#0B1F3A]/90"
                  aria-hidden="true"
                />
                <div className="relative z-10 max-w-7xl mx-auto w-full px-6 pt-16 pb-36 lg:pt-20 lg:pb-44">
                  <div className="max-w-3xl space-y-5">
                    <h1 className="font-display text-[clamp(2.5rem,5.2vw,4.5rem)] font-bold text-white leading-[1.06] tracking-tight drop-shadow-sm">
                      Discover the World. We’ll Plan the Journey.
                    </h1>
                    <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-2xl">
                      Explore beautiful destinations, discover unforgettable places, find comfortable stays,
                      and create your perfect journey with intelligent AI travel planning.
                    </p>
                  </div>
                </div>
              </div>

              {/* Floating Prominent Travel Planner Form */}
              <div id="planner" className="relative z-20 max-w-7xl mx-auto px-6 -mt-28 lg:-mt-32 pb-16 scroll-mt-24">
                <TripPlannerForm
                  initialValues={prefillValues}
                  isSubmitting={isSubmitting}
                  activeStep={activeStep}
                  errorMessage={errorMessage}
                  onSubmit={handlePlanSubmit}
                />
              </div>
            </section>

            {/* POPULAR DESTINATIONS WITH SEARCH & FILTER */}
            <section id="explore" className="py-20 bg-white scroll-mt-16">
              <div className="max-w-7xl mx-auto px-6 space-y-10">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                  <div>
                    <p className="text-xs font-semibold text-[#0E9AA7]">Explore Destinations</p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] mt-1">
                      Popular Destinations
                    </h2>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search destinations..."
                        aria-label="Search popular destinations"
                        className="w-full sm:w-56 pl-9 pr-3.5 py-2 text-sm bg-[#F3F7FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 bg-[#F3F7FA] p-1 rounded-lg">
                      {(['All', 'Coastal', 'Culture', 'Nature', 'Heritage'] as DestFilter[]).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveFilter(cat)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                            activeFilter === cat
                              ? 'bg-[#0B1F3A] text-white'
                              : 'text-slate-600 hover:text-[#0B1F3A]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredDestinations.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    No matching destinations found. Try another search or enter any city directly in the planner above!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                    {filteredDestinations.map((dest) => (
                      <article
                        key={dest.id}
                        className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl transition-all flex flex-col"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-slate-200">
                          <SmartImage
                            src={dest.image}
                            alt={dest.name}
                            allowProxyFallback={false}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            containerClassName="w-full h-full relative overflow-hidden"
                          />
                        </div>
                        <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-2">
                            <p className="text-xs text-[#0E9AA7] font-medium">
                              {dest.category} · {dest.duration} · Best: {dest.bestTime}
                            </p>
                            <h3 className="font-display text-2xl font-semibold text-[#0B1F3A]">
                              {dest.name}
                            </h3>
                            <p className="text-sm text-slate-600 leading-relaxed">{dest.tagline}</p>
                          </div>
                          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                            <span className="text-xs font-mono-tabular text-slate-500">
                              Guide budget ${dest.suggestedBudget.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectDestination(dest)}
                              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E07A3D] hover:text-[#C86428] whitespace-nowrap"
                            >
                              <span>Plan this trip</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* HISTORICAL DESTINATIONS */}
            <section className="py-20 bg-[#F3F7FA]">
              <div className="max-w-7xl mx-auto px-6 space-y-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E07A3D]">
                      <Landmark className="w-3.5 h-3.5" /> Stories Carved in Stone
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] mt-1">
                      Historical Destinations
                    </h2>
                  </div>
                  <p className="text-sm text-slate-600">Select any landmark for history, visiting hours guidance, and tips.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
                  {HISTORICAL_PLACES.map((place) => (
                    <article
                      key={place.name}
                      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                        <SmartImage
                          src={place.image}
                          alt={place.name}
                          allowProxyFallback={false}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          containerClassName="w-full h-full relative overflow-hidden"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <p className="text-xs text-[#E07A3D] font-medium">
                            {place.destination} · {place.visit_duration}
                          </p>
                          <h3 className="font-display text-2xl font-semibold text-[#0B1F3A]">
                            {place.name}
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                            {place.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveShowcasePlace(showcaseToPlace(place))}
                          className="text-left text-sm font-semibold text-[#0E4D7B] hover:underline pt-2"
                        >
                          Read historical guide →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* NATURAL WONDERS */}
            <section className="py-20 bg-white">
              <div className="max-w-7xl mx-auto px-6 space-y-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E9AA7]">
                      <Mountain className="w-3.5 h-3.5" /> Unforgettable Landscapes
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] mt-1">
                      Natural Wonders
                    </h2>
                  </div>
                  <p className="text-sm text-slate-600">Glacial lakes, waterfalls, and alpine trails worth the journey.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
                  {NATURAL_WONDERS.map((place) => (
                    <article
                      key={place.name}
                      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                        <SmartImage
                          src={place.image}
                          alt={place.name}
                          allowProxyFallback={false}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          containerClassName="w-full h-full relative overflow-hidden"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <p className="text-xs text-[#0E9AA7] font-medium">
                            {place.destination} · {place.category}
                          </p>
                          <h3 className="font-display text-2xl font-semibold text-[#0B1F3A]">
                            {place.name}
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                            {place.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveShowcasePlace(showcaseToPlace(place))}
                          className="text-left text-sm font-semibold text-[#0E4D7B] hover:underline pt-2"
                        >
                          Explore visitor details →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* RECOMMENDED STAYS (HONEST NEIGHBORHOOD GUIDES) */}
            <section className="py-20 bg-gradient-to-br from-[#0B1F3A] via-[#0E4D7B] to-[#0B3B5F] text-white">
              <div className="max-w-7xl mx-auto px-6 space-y-10">
                <div className="max-w-2xl space-y-2">
                  <p className="text-xs font-semibold text-[#5EEAD4]">Where to Stay</p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold">
                    Find the Right Neighborhood for Your Stay
                  </h2>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    Choose a destination in the planner above to see tailored hotel suggestions, estimated
                    nightly costs, amenities, and direct links to verify live room photos and pricing.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {STAY_GUIDE_NOTES.map((stay) => (
                    <div
                      key={stay.name}
                      className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-2">
                        <p className="text-xs text-[#7DD3FC] font-medium">
                          {stay.destination} · {stay.category}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-white">{stay.name}</h3>
                        <p className="text-xs text-slate-300 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {stay.location}
                        </p>
                        <p className="text-sm text-slate-100 leading-relaxed pt-1">{stay.blurb}</p>
                      </div>
                      <div className="pt-4 border-t border-white/15 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-200">{stay.highlights}</span>
                        <button
                          type="button"
                          onClick={() => prefillAndScroll({ destination: stay.destination })}
                          className="text-xs font-semibold text-[#FDBA74] hover:text-white whitespace-nowrap"
                        >
                          See stays →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* TRAVEL INSPIRATION */}
            <section className="py-20 bg-white">
              <div className="max-w-7xl mx-auto px-6 space-y-10">
                <div>
                  <p className="text-xs font-semibold text-[#E07A3D]">Editorial Guides</p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] mt-1">
                    Travel Inspiration
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
                  {TRAVEL_INSPIRATION.map((story) => (
                    <button
                      key={story.title}
                      type="button"
                      onClick={() =>
                        prefillAndScroll({
                          destination: story.destination,
                          budget: story.budget,
                          preferences: story.preferences,
                          interests: story.interests,
                        })
                      }
                      className="group text-left bg-[#F3F7FA] rounded-2xl overflow-hidden border border-slate-200 flex flex-col hover:shadow-lg transition-all"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                        <SmartImage
                          src={story.image}
                          alt={story.title}
                          allowProxyFallback={false}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          containerClassName="w-full h-full relative overflow-hidden"
                        />
                      </div>
                      <div className="p-6 space-y-2">
                        <p className="text-xs font-semibold text-[#0E9AA7]">{story.readTag}</p>
                        <h3 className="font-display text-xl font-semibold text-[#0B1F3A] group-hover:text-[#0E4D7B] transition-colors">
                          {story.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">{story.subtitle}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* ABOUT */}
            <section id="about" className="py-20 bg-[#F3F7FA] border-y border-slate-200 scroll-mt-16">
              <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-5">
                  <p className="text-xs font-semibold text-[#0E9AA7] mb-2">About TripMate AI</p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] leading-tight">
                    Thoughtful travel guides built around how you actually explore
                  </h2>
                </div>
                <div className="lg:col-span-7 space-y-4 text-base text-slate-600 leading-relaxed">
                  <p>
                    Planning a memorable trip shouldn’t take twelve browser tabs and hours of guesswork.
                    TripMate AI brings together heritage landmarks, scenic natural wonders, comfortable
                    neighborhood stays, local food discoveries, and clear budgets in one organized plan.
                  </p>
                  <p>
                    We also believe in honesty: live flight schedules appear only when available from real
                    aviation feeds, historical facts and stay suggestions come with direct links so you can
                    verify current prices and hours, and every estimated cost is clearly labeled.
                  </p>
                </div>
              </div>
            </section>

            {/* CONTACT */}
            <section id="contact" className="py-20 bg-white scroll-mt-16">
              <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <p className="text-xs font-semibold text-[#E07A3D]">Contact Us</p>
                  <h2 className="font-display text-3xl font-bold text-[#0B1F3A]">
                    Need help planning your next escape?
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Send us a note with destination ideas, accessibility questions, or feedback about
                    TripMate AI.
                  </p>
                </div>

                <form
                  onSubmit={handleContactSubmit}
                  className="lg:col-span-7 bg-[#F3F7FA] border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
                  noValidate
                >
                  {contactFeedback && (
                    <div
                      role="status"
                      className={`text-sm px-4 py-3 rounded-lg border ${
                        contactFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {contactFeedback.text}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="c-name" className="text-xs font-semibold text-slate-700">Name</label>
                      <input
                        id="c-name"
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Your name"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="c-email" className="text-xs font-semibold text-slate-700">Email</label>
                      <input
                        id="c-email"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c-msg" className="text-xs font-semibold text-slate-700">Message</label>
                    <textarea
                      id="c-msg"
                      rows={3}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Tell us about your upcoming trip or question..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E9AA7]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0E4D7B] hover:bg-[#0B3B5F] rounded-lg transition-colors"
                  >
                    Send Message
                  </button>
                </form>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="bg-[#0B1F3A] text-slate-300 py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Compass className="w-5 h-5 text-[#5EEAD4]" />
            <span>TripMate AI</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button type="button" onClick={() => { setView('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white">
              Home
            </button>
            <button type="button" onClick={() => scrollToSection('explore')} className="hover:text-white">
              Explore Destinations
            </button>
            <button type="button" onClick={() => scrollToSection('planner')} className="hover:text-white">
              Plan Your Trip
            </button>
            <button type="button" onClick={() => { loadTrips(); setView('my-trips'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white">
              My Trips
            </button>
            <button type="button" onClick={() => scrollToSection('about')} className="hover:text-white">
              About
            </button>
            <button type="button" onClick={() => scrollToSection('contact')} className="hover:text-white">
              Contact
            </button>
          </div>
          <p className="text-xs text-slate-400">&copy; 2026 TripMate AI</p>
        </div>
      </footer>

      <PlaceDetailModal
        place={activeShowcasePlace}
        onClose={() => setActiveShowcasePlace(null)}
        onPlanToPlace={(loc) => {
          const match = POPULAR_DESTINATIONS.find((d) =>
            loc.toLowerCase().includes(d.country.toLowerCase()) ||
            loc.toLowerCase().includes(d.name.split(',')[0].toLowerCase())
          );
          prefillAndScroll({
            destination: match ? match.name : loc.split(',').slice(-2).join(',').trim() || loc,
          });
        }}
      />
    </div>
  );
}
