import React, { useEffect, useState } from 'react';
import { Clock, ExternalLink, MapPin, Ticket, X, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { HotelOption, PlaceRecommendation } from '../types/trip';
import { SmartImage } from './SmartImage';
import { getRepresentativeHotelImage, getRepresentativePlaceFallback } from '../data/destinations';

interface PlaceModalProps {
  place: PlaceRecommendation | null;
  onClose: () => void;
  onPlanToPlace?: (destination: string) => void;
}

export const PlaceDetailModal: React.FC<PlaceModalProps> = ({ place, onClose, onPlanToPlace }) => {
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    setUsingFallback(false);
    if (!place) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [place, onClose]);

  if (!place) return null;

  const fallbackImg = getRepresentativePlaceFallback(place.kind, place.category);
  const showRepBadge = place.image_is_placeholder || !place.image_url || usingFallback;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="place-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] bg-gradient-to-br from-[#0B1F3A] to-[#0E4D7B] overflow-hidden">
          <SmartImage
            src={place.image_is_placeholder ? undefined : place.image_url}
            candidates={place.image_is_placeholder ? [] : place.image_urls}
            fallbackSrc={fallbackImg}
            fallbackLabel="Representative image"
            alt={place.name}
            loading="eager"
            className="w-full h-full object-cover"
            containerClassName="w-full h-full relative overflow-hidden"
            onStatusChange={({ usingFallback: fb }) => setUsingFallback(fb)}
          />
          {showRepBadge ? (
            <div className="absolute bottom-3 left-3 bg-[#0B1F3A]/85 backdrop-blur-xs text-white text-xs px-3 py-1.5 rounded-md">
              Representative image · Verify location photos via source link
            </div>
          ) : (
            place.image_source && (
              <div className="absolute bottom-3 left-3 bg-[#0B1F3A]/75 backdrop-blur-xs text-white text-[11px] px-2.5 py-1 rounded-md">
                Photo: {place.image_source}
              </div>
            )
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail view"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0B1F3A] flex items-center justify-center shadow"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#0E9AA7]">
              {place.kind === 'historical' ? 'Historical Place' : 'Natural Wonder'} · {place.category}
            </p>
            <h2 id="place-modal-title" className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F3A] mt-1">
              {place.name}
            </h2>
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="w-4 h-4 text-[#0E4D7B] shrink-0" />
              <span>{place.location}</span>
            </p>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{place.description}</p>

          <div className="space-y-4 border-t border-slate-200 pt-5 text-sm">
            {place.historical_background && (
              <div>
                <h3 className="font-semibold text-[#0B1F3A] mb-1">Background</h3>
                <p className="text-slate-600 leading-relaxed">{place.historical_background}</p>
              </div>
            )}
            <div>
              <h3 className="font-semibold text-[#0B1F3A] mb-1">Why it’s famous</h3>
              <p className="text-slate-600 leading-relaxed">{place.why_famous}</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#0B1F3A] mb-1">What you’ll experience</h3>
              <p className="text-slate-600 leading-relaxed">{place.visitor_experience}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#F3F7FA] rounded-lg p-4 text-xs">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1 text-slate-500">
                <Calendar className="w-3.5 h-3.5" /> Best time
              </p>
              <p className="font-medium text-[#0B1F3A]">{place.best_time_to_visit}</p>
            </div>
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="w-3.5 h-3.5" /> Duration
              </p>
              <p className="font-medium text-[#0B1F3A]">{place.visit_duration}</p>
            </div>
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1 text-slate-500">
                <Ticket className="w-3.5 h-3.5" /> Entry fee
              </p>
              <p className="font-medium text-[#0B1F3A]">{place.entry_fee_info}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <a
              href={place.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0E4D7B] hover:underline"
            >
              <span>Read more ({place.source_name})</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            {onPlanToPlace && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPlanToPlace(place.location);
                }}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#E07A3D] hover:bg-[#C86428] rounded-md transition-colors"
              >
                Plan a trip here
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface HotelModalProps {
  hotel: HotelOption | null;
  hotelIndex?: number;
  onClose: () => void;
}

export const HotelDetailModal: React.FC<HotelModalProps> = ({ hotel, hotelIndex = 0, onClose }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
    setUsingFallback(false);
    if (!hotel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotel, onClose]);

  if (!hotel) return null;

  const gallery =
    hotel.gallery && hotel.gallery.length > 0
      ? hotel.gallery
      : hotel.image_url && !hotel.image_is_placeholder
      ? [{ url: hotel.image_url, label: 'Property Photo', source: hotel.image_source || 'Verified source' }]
      : [];

  const rep = getRepresentativeHotelImage(hotelIndex, hotel.category);
  const activePhoto = gallery[activeIdx];
  const showRepBadge = gallery.length === 0 || usingFallback;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hotel-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] bg-gradient-to-br from-[#0B1F3A] via-[#0E4D7B] to-[#0E9AA7] overflow-hidden">
          <SmartImage
            src={activePhoto?.url}
            fallbackSrc={rep.src}
            fallbackLabel={rep.label}
            alt={`${hotel.name}${activePhoto ? ` — ${activePhoto.label}` : ''}`}
            loading="eager"
            className="w-full h-full object-cover"
            containerClassName="w-full h-full relative overflow-hidden"
            onStatusChange={({ usingFallback: fb }) => setUsingFallback(fb)}
          />

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous hotel photo"
                onClick={() => setActiveIdx((prev) => (prev - 1 + gallery.length) % gallery.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#0B1F3A] flex items-center justify-center shadow"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next hotel photo"
                onClick={() => setActiveIdx((prev) => (prev + 1) % gallery.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#0B1F3A] flex items-center justify-center shadow"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {showRepBadge ? (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto bg-[#0B1F3A]/85 backdrop-blur-xs text-white text-xs px-3 py-1.5 rounded-md">
              Representative image — verify actual photos of {hotel.name} on the booking website
            </div>
          ) : (
            activePhoto && (
              <div className="absolute bottom-3 left-3 bg-[#0B1F3A]/80 backdrop-blur-xs text-white text-xs px-3 py-1 rounded-md">
                {activePhoto.label} · {activePhoto.source}
              </div>
            )
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close hotel details"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0B1F3A] flex items-center justify-center shadow"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {gallery.length > 1 && (
          <div className="px-6 pt-4 flex items-center gap-2.5 overflow-x-auto">
            {gallery.map((item, idx) => (
              <button
                key={`${item.url}-${idx}`}
                type="button"
                onClick={() => {
                  setUsingFallback(false);
                  setActiveIdx(idx);
                }}
                className={`relative shrink-0 w-24 aspect-[4/3] rounded-md overflow-hidden border-2 transition-all ${
                  idx === activeIdx
                    ? 'border-[#0E4D7B] ring-2 ring-[#0E4D7B]/25'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                <SmartImage
                  src={item.url}
                  fallbackSrc={rep.src}
                  alt={`${hotel.name} ${item.label}`}
                  className="w-full h-full object-cover"
                  containerClassName="w-full h-full relative overflow-hidden"
                />
                <span className="absolute inset-x-0 bottom-0 bg-[#0B1F3A]/70 text-white text-[10px] py-0.5 truncate px-1">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#0E9AA7]">
              {hotel.category} · {hotel.source_name}
            </p>
            <h2 id="hotel-modal-title" className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1F3A] mt-1">
              {hotel.name}
            </h2>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="w-4 h-4 text-[#0E4D7B] shrink-0" />
              <span>{hotel.address}</span>
            </p>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{hotel.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F3F7FA] rounded-lg p-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Estimated nightly rate</p>
              <p className="font-semibold font-mono-tabular text-[#0B1F3A] mt-0.5">{hotel.price_per_night}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Estimated total stay</p>
              <p className="font-semibold font-mono-tabular text-[#0B1F3A] mt-0.5">{hotel.total_estimated_cost}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Room & availability</p>
              <p className="text-slate-700 mt-0.5 text-xs">{hotel.room_info}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Distance to highlights</p>
              <p className="text-slate-700 mt-0.5 text-xs">{hotel.distance_to_attractions}</p>
            </div>
          </div>

          {hotel.amenities.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[#0B1F3A] mb-2">Common amenities (verify on booking site)</h3>
              <p className="text-sm text-slate-600">{hotel.amenities.join(' · ')}</p>
            </div>
          )}

          <p className="text-xs text-slate-500">
            Ratings & reviews: {hotel.rating_info}. Research-based suggestions are not confirmed room bookings.
          </p>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Close
            </button>
            <a
              href={hotel.booking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0E4D7B] hover:bg-[#0B3B5F] rounded-md transition-colors"
            >
              <span>Visit Booking Website</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
