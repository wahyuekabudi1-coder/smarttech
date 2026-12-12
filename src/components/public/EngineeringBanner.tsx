import React from 'react';

const TRUST_POINTS = [
  {
    icon: 'verified_user',
    title: 'Hak Kepemilikan Penuh',
    detail: 'Website dan kode sumber menjadi milik pelanggan.',
  },
  {
    icon: 'lock',
    title: 'Privasi & NDA Resmi',
    detail: 'Perlindungan informasi bisnis sesuai kesepakatan.',
  },
  {
    icon: 'tune',
    title: 'Sesuai Kebutuhan Bisnis',
    detail: 'Dikembangkan mengikuti alur kerja perusahaan Anda.',
  },
  {
    icon: 'support_agent',
    title: 'Dukungan Pasca-Rilis',
    detail: 'Pendampingan dan garansi teknis sesuai paket.',
  },
];

export const EngineeringBanner: React.FC = () => {
  return (
    <section
      aria-label="Keunggulan & Komitmen Smart Tech Digital"
      className="bg-white border-y border-neutral-border py-6"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-8">
          {TRUST_POINTS.map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-blue text-[20px] mt-0.5 shrink-0"
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-sm text-navy leading-snug">
                  {item.title}
                </p>
                <p className="text-xs text-neutral-muted mt-0.5 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
