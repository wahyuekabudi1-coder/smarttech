import React from 'react';
import { ArrowRight, Calendar, ShoppingBag, Sparkles } from 'lucide-react';
import { ELANE_IMAGES } from '../../data/elaneBoutique';
import { ElaneImage } from './ElaneImage';

interface StaticPageProps {
  onNavigate: (path: string) => void;
}

export const ElaneHowItWorksPage: React.FC<StaticPageProps> = ({
  onNavigate,
}) => {
  const rentalSteps = [
    {
      step: '01',
      title: 'Browse Collection',
      description:
        'Explore our three distinct worlds — Wedding Collection (bride & groom), Party Wear & Family Collection (matching family outfits), and Chinese Traditional Wear.',
    },
    {
      step: '02',
      title: 'Choose Outfit',
      description:
        'Inspect fabric details, sizing, and colorways on the product detail page. Rental-eligible silhouettes display a dedicated Rent Now pathway.',
    },
    {
      step: '03',
      title: 'Select Appointment Date',
      description:
        'Choose an upcoming date on our interactive boutique calendar. Past dates are automatically blocked so scheduling stays effortless.',
    },
    {
      step: '04',
      title: 'Select Session (08:00–10:00 / 12:00–14:00 / 18:00–20:00)',
      description:
        'Pick one of three curated two-hour daily fitting sessions directly from interactive availability cards tailored for unhurried private styling.',
    },
    {
      step: '05',
      title: 'Confirm Appointment',
      description:
        'Submit your preferred size and guest details to receive an immediate demo booking confirmation reference for your visit.',
    },
    {
      step: '06',
      title: 'Visit Boutique / Fitting / Return',
      description:
        'Experience your private fitting, celebrate your milestone effortlessly, and return the garment for specialist atelier care.',
    },
  ];

  const buyingSteps = [
    {
      step: '01',
      title: 'Browse Collection',
      description:
        'Filter the catalog for purchase-eligible evening gowns, bridal dresses, and heritage qipaos crafted for permanent wardrobe ownership.',
    },
    {
      step: '02',
      title: 'Select Size & Color',
      description:
        'Choose your tailored size and available boutique shade directly on the product page after reviewing material and garment care guidance.',
    },
    {
      step: '03',
      title: 'Add to Cart',
      description:
        'Place your selected purchase pieces into the online Shopping Bag while keeping any rental fitting reservations completely separate.',
    },
    {
      step: '04',
      title: 'Review Cart',
      description:
        'Adjust quantities, verify sizes and shades, or remove pieces as your subtotal updates automatically in real time.',
    },
    {
      step: '05',
      title: 'Complete Demo Checkout',
      description:
        'Enter sample delivery details and review the itemized order summary including simulated boutique shipping.',
    },
    {
      step: '06',
      title: 'Receive Demo Order Confirmation',
      description:
        'Click Place Demo Order to preview an instant, transparent frontend order confirmation screen.',
    },
  ];

  return (
    <div className="bg-[#F8F5EF] text-[#382B29]">
      {/* Page Hero */}
      <section className="bg-white border-b border-[#E8DFD2] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
            Step-by-Step Guide
          </p>
          <h1 className="font-heading text-4xl sm:text-5xl text-[#382B29] mt-2">
            How ÉLANE BOUTIQUE Works
          </h1>
          <p className="text-base text-[#382B29]/70 mt-4 max-w-2xl leading-relaxed">
            Two distinct, thoughtfully designed journeys — whether you wish to
            schedule a private boutique rental fitting or purchase a piece for
            your permanent collection.
          </p>
        </div>
      </section>

      {/* Two Structured 6-Step Columns */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-24 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          {/* How Rental Works */}
          <div className="bg-white border border-[#E8DFD2] p-8 sm:p-10 space-y-8">
            <div className="space-y-2 pb-5 border-b border-[#E8DFD2]">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#C7A46A] font-medium inline-flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" />
                <span>Private Fitting Flow</span>
              </p>
              <h2 className="font-heading text-3xl text-[#6D263D]">
                How Rental Works
              </h2>
            </div>

            <ol className="space-y-6">
              {rentalSteps.map((item) => (
                <li key={item.step} className="flex items-start gap-4">
                  <span className="font-heading text-xl text-[#C7A46A] leading-none pt-0.5 tabular-nums shrink-0">
                    {item.step}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm uppercase tracking-[0.12em] font-semibold text-[#382B29]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#382B29]/70 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="pt-4 border-t border-[#E8DFD2]">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/rental-appointment')}
                className="w-full py-3.5 px-6 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Schedule Rental Appointment</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* How Buying Works */}
          <div className="bg-white border border-[#E8DFD2] p-8 sm:p-10 space-y-8">
            <div className="space-y-2 pb-5 border-b border-[#E8DFD2]">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#C7A46A] font-medium inline-flex items-center gap-2">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Online Boutique Flow</span>
              </p>
              <h2 className="font-heading text-3xl text-[#382B29]">
                How Buying Works
              </h2>
            </div>

            <ol className="space-y-6">
              {buyingSteps.map((item) => (
                <li key={item.step} className="flex items-start gap-4">
                  <span className="font-heading text-xl text-[#C7A46A] leading-none pt-0.5 tabular-nums shrink-0">
                    {item.step}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm uppercase tracking-[0.12em] font-semibold text-[#382B29]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#382B29]/70 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="pt-4 border-t border-[#E8DFD2]">
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/shop?mode=buy')}
                className="w-full py-3.5 px-6 bg-[#382B29] hover:bg-[#6D263D] text-white text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Shop Purchase Collection</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const ElaneAboutPage: React.FC<StaticPageProps> = ({ onNavigate }) => {
  return (
    <div className="bg-[#F8F5EF] text-[#382B29]">
      {/* Editorial Header */}
      <section className="bg-white border-b border-[#E8DFD2] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>About ÉLANE BOUTIQUE</span>
            </p>
            <h1 className="font-heading text-4xl sm:text-5xl text-[#382B29] leading-[1.12]">
              A Boutique Experience Beyond Fashion.
            </h1>
            <p className="text-base text-[#382B29]/75 leading-relaxed">
              ÉLANE BOUTIQUE celebrates modern elegance through curated occasion
              attire — offering both private boutique rental fittings and online
              wardrobe ownership under one serene roof.
            </p>
            <p className="text-sm text-[#382B29]/70 leading-relaxed">
              Every silhouette across our Wedding Collection (bride &amp; groom
              attire), Party Wear &amp; Family Collection (coordinated family
              matching sets), and Chinese Traditional Wear is curated for
              luminous fabrics, refined tailoring, and unmistakable harmony.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-5">
            <div className="aspect-[3/4] overflow-hidden border border-[#E8DFD2] bg-[#E8DFD2]">
              <ElaneImage
                src={ELANE_IMAGES.weddingCouple}
                alt="ÉLANE BOUTIQUE bridal and groom wedding attire"
                fallbackLabel="Wedding Collection"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="aspect-[3/4] overflow-hidden border border-[#E8DFD2] bg-[#E8DFD2] mt-10">
              <ElaneImage
                src={ELANE_IMAGES.familyBurgundySet}
                alt="ÉLANE BOUTIQUE coordinated family matching party outfits"
                fallbackLabel="Party Wear & Family Collection"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Three Boutique Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              num: '01',
              title: 'Three Distinct Collections',
              body: 'Wedding Collection (bride & groom), Party Wear & Family Collection (coordinated family outfits), and Chinese Traditional Wear each stay completely separate with dedicated curation.',
            },
            {
              num: '02',
              title: 'Flexible Rent or Own Philosophy',
              body: 'We honor how modern wardrobes work: reserve couture silhouettes for once-in-a-lifetime evenings or purchase signature pieces to cherish permanently.',
            },
            {
              num: '03',
              title: 'Unhurried Private Appointments',
              body: 'Structured around three calm daily fitting sessions (08:00–10:00, 12:00–14:00, and 18:00–20:00) so every consultation feels attentive and personal.',
            },
          ].map((pillar) => (
            <div
              key={pillar.num}
              className="bg-white border border-[#E8DFD2] p-8 space-y-4"
            >
              <span className="font-heading text-2xl text-[#C7A46A]">
                {pillar.num}
              </span>
              <h2 className="font-heading text-2xl text-[#382B29]">
                {pillar.title}
              </h2>
              <p className="text-sm text-[#382B29]/70 leading-relaxed">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>

        {/* Transparent Demo Portfolio Note */}
        <div className="mt-14 bg-white border border-[#C7A46A]/60 p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#C7A46A] font-medium">
              Smart Tech Digital Indonesia · Portfolio Showcase
            </p>
            <h3 className="font-heading text-2xl text-[#382B29]">
              Interactive Custom Boutique Concept
            </h3>
            <p className="text-sm text-[#382B29]/70 leading-relaxed">
              ÉLANE BOUTIQUE is an interactive frontend demonstration created by
              Smart Tech Digital Indonesia to showcase luxury fashion e-commerce
              design, multi-category SEO landing pages, shopping cart checkout,
              and session-based rental appointment scheduling.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique/shop')}
              className="px-6 py-3.5 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
            >
              Explore Catalog
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/elane-boutique/rental-appointment')}
              className="px-6 py-3.5 border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
            >
              Book Demo Fitting
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
