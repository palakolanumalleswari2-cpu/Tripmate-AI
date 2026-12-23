export type DataSourceStatus = 'verified_live' | 'research_suggestion' | 'estimated' | 'unavailable';

export interface TripRequestPayload {
  origin: string;
  destination: string;
  departure_date: string;
  return_date: string;
  travellers: number;
  duration_days: number;
  budget: number;
  currency: string;
  preferences: string;
  interests: string[];
  special_requirements: string;
  natural_language_request: string;
  thread_id?: string;
}

export interface PhotoItem {
  url: string;
  label: string;
  source: string;
}

export interface PlaceRecommendation {
  name: string;
  kind: 'historical' | 'natural';
  category: string;
  location: string;
  description: string;
  historical_background: string;
  why_famous: string;
  visitor_experience: string;
  best_time_to_visit: string;
  visit_duration: string;
  entry_fee_info: string;
  source_url: string;
  source_name: string;
  image_url: string | null;
  image_urls?: string[];
  image_source: string;
  image_is_placeholder: boolean;
}

export interface FlightOption {
  airline: string;
  flight_number: string;
  departure_airport: string;
  arrival_airport: string;
  departure_time: string;
  arrival_time: string;
  status: string;
  source_url?: string;
  data_source: DataSourceStatus;
}

export interface FlightAgentOutput {
  status: DataSourceStatus;
  summary: string;
  flights: FlightOption[];
  notes: string[];
}

export interface HotelOption {
  name: string;
  category: string;
  location: string;
  address: string;
  description: string;
  room_info: string;
  price_per_night: string;
  total_estimated_cost: string;
  amenities: string[];
  distance_to_attractions: string;
  rating_info: string;
  booking_url: string;
  source_name: string;
  data_source: DataSourceStatus;
  image_url: string | null;
  image_urls?: string[];
  gallery?: PhotoItem[];
  image_source: string;
  image_is_placeholder: boolean;
}

export interface HotelAgentOutput {
  status: DataSourceStatus;
  summary: string;
  hotels: HotelOption[];
  notes: string[];
}

export interface ItineraryActivity {
  order: number;
  time_of_day: 'Morning' | 'Afternoon' | 'Evening';
  place_name: string;
  description: string;
  location: string;
  duration: string;
  estimated_expense: string;
  image_url: string | null;
}

export interface RestaurantSuggestion {
  name: string;
  cuisine: string;
  area: string;
  note: string;
  price_tier: string;
}

export interface DayItinerary {
  day_number: number;
  date_label: string;
  theme: string;
  activities: ItineraryActivity[];
  recommended_restaurants: RestaurantSuggestion[];
  estimated_day_cost: number;
  travel_note: string;
}

export interface BudgetBreakdown {
  flights: number;
  accommodation: number;
  food: number;
  local_transportation: number;
  attraction_tickets: number;
  other: number;
  total_estimated: number;
  remaining_budget: number;
  budget_limit: number;
  currency: string;
  within_budget: boolean;
  budget_tips: string[];
  note: string;
}

export interface TripPlanResponse {
  thread_id: string;
  session_id: string;
  created_at: string;
  request: TripRequestPayload;
  overview: {
    origin: string;
    destination: string;
    departure_date: string;
    return_date: string;
    travellers: number;
    duration_days: number;
    estimated_total_budget: number;
    budget_limit: number;
    currency: string;
    preferences: string;
    interests: string[];
    special_requirements: string;
    summary: string;
    hero_image_url: string | null;
    hero_image_urls?: string[];
  };
  historical_places: PlaceRecommendation[];
  natural_places: PlaceRecommendation[];
  flights: FlightAgentOutput;
  hotels: HotelAgentOutput;
  itinerary: DayItinerary[];
  budget_breakdown: BudgetBreakdown;
  final_recommendations: {
    travel_tips: string[];
    important_considerations: string[];
    destination_recommendations: string[];
    budget_suggestions: string[];
  };
  warnings: string[];
  verification_notice: string;
}

export interface SavedTripSummary {
  thread_id: string;
  origin: string;
  destination: string;
  departure_date: string;
  return_date: string;
  duration_days: number;
  travellers: number;
  budget_limit: number;
  currency: string;
  created_at: string;
  hero_image_url?: string | null;
}
