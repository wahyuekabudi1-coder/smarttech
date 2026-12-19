import React from 'react';
import { useLanguage } from '../../i18n';
import { NetworkNodes } from './TechVisualMotifs';

const TRUST_POINTS = [
  {
    icon: 'verified_user',
    title: 'Hak Kepemilikan Penuh',
    titleEn: 'Full Source Code Ownership',
    detail: 'Website dan kode sumber menjadi milik pelanggan.',
    detailEn: 'Your website, systems, and source code belong 100% to your business.',
  },
  {
    icon: 'lock',
    title: 'Privasi & NDA Resmi',
    titleEn: 'Official NDA & Data Privacy',
    detail: 'Perlindungan informasi bisnis sesuai kesepakatan.',
    detailEn: 'Strict business data protection governed by formal confidentiality agreements.',
  },
  {
    icon: 'tune',
    title: 'Sesuai Kebutuhan Bisnis',
    titleEn: 'Tailored to Business Workflows',
    detail: 'Dikembangkan mengikuti alur kerja perusahaan Anda.',
    detailEn: 'Engineered around your operational processes and growth roadmap.',
  },
  {
    icon: 'support_agent',
    title: 'Dukungan Pasca-Rilis',
    titleEn: 'Post-Launch Support',
    detail: 'Pendampingan dan garansi teknis sesuai paket.',
    detailEn: 'Dedicated onboarding, maintenance guidance, and technical warranty.',
  },
];

export const EngineeringBanner: React.FC = () => {
  const { isId } = useLanguage();

  return (
    <section
      aria-label={
        isId
          ? 'Keunggulan & Komitmen Smart Tech Digital Indonesia'
          : 'Smart Tech Digital Indonesia Commitments'
      }
      className="relative overflow-hidden bg-white border-y border-neutral-border py-6"
    >
      <NetworkNodes variant="banner" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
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
                  {isId ? item.title : item.titleEn}
                </p>
                <p className="text-xs text-neutral-muted mt-0.5 leading-relaxed">
                  {isId ? item.detail : item.detailEn}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
