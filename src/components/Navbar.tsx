import React, { useState } from 'react';
import { Compass, Menu, X } from 'lucide-react';

interface NavbarProps {
  onNavigateHome: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenMyTrips: () => void;
  onOpenPlanner: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onNavigateHome,
  onNavigateSection,
  onOpenMyTrips,
  onOpenPlanner,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const run = (fn: () => void) => {
    setMobileOpen(false);
    fn();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => run(onNavigateHome)}
          className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0E4D7B]"
        >
          <Compass className="w-5 h-5 text-[#0E9AA7]" aria-hidden="true" />
          <span>TripMate AI</span>
        </button>

        {/* Zone 2: Clean single-line traveler navigation */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700" aria-label="Primary">
          <button
            type="button"
            onClick={() => run(onNavigateHome)}
            className="hover:text-[#0E4D7B] transition-colors whitespace-nowrap shrink-0"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => run(() => onNavigateSection('explore'))}
            className="hover:text-[#0E4D7B] transition-colors whitespace-nowrap shrink-0"
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => run(onOpenMyTrips)}
            className="hover:text-[#0E4D7B] transition-colors whitespace-nowrap shrink-0"
          >
            My Trips
          </button>
          <button
            type="button"
            onClick={() => run(() => onNavigateSection('about'))}
            className="hover:text-[#0E4D7B] transition-colors whitespace-nowrap shrink-0"
          >
            About
          </button>
          <button
            type="button"
            onClick={() => run(() => onNavigateSection('contact'))}
            className="hover:text-[#0E4D7B] transition-colors whitespace-nowrap shrink-0"
          >
            Contact
          </button>
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => run(onOpenPlanner)}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#E07A3D] hover:bg-[#C86428] rounded-md transition-colors whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07A3D]"
          >
            Plan Your Trip
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-slate-700 hover:text-[#0B1F3A] rounded-md"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="md:hidden border-t border-slate-200 bg-white px-6 py-4 flex flex-col gap-3 text-sm font-medium text-slate-700">
          <button type="button" onClick={() => run(onNavigateHome)} className="text-left py-1.5">
            Home
          </button>
          <button type="button" onClick={() => run(() => onNavigateSection('explore'))} className="text-left py-1.5">
            Explore Destinations
          </button>
          <button type="button" onClick={() => run(onOpenMyTrips)} className="text-left py-1.5">
            My Trips
          </button>
          <button type="button" onClick={() => run(() => onNavigateSection('about'))} className="text-left py-1.5">
            About
          </button>
          <button type="button" onClick={() => run(() => onNavigateSection('contact'))} className="text-left py-1.5">
            Contact
          </button>
        </nav>
      )}
    </header>
  );
};
