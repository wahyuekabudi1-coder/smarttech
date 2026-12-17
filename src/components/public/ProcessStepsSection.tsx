import React from 'react';
import { type Language, translations } from '../../i18n';

interface ProcessStepsSectionProps {
  currentLang: Language;
}

export const ProcessStepsSection: React.FC<ProcessStepsSectionProps> = ({ currentLang }) => {
  const t = translations[currentLang];
  const isId = currentLang === 'id';

  const steps = isId
    ? [
        {
          step: '01',
          title: 'Analisis Kebutuhan & Discovery',
          desc: 'Bedah ide bisnis, pemetaan arsitektur database, dan penyusunan Functional Specification Document (FSD) yang jelas tanpa asumsi.',
        },
        {
          step: '02',
          title: 'Prototipe Interaktif & UI/UX',
          desc: 'Visualisasi desain Figma interaktif beresolusi tinggi sebelum penulisan baris kode pertama dimulai.',
        },
        {
          step: '03',
          title: 'Agile Sprint & Demo Mingguan',
          desc: 'Pengerjaan kode modular bertahap dengan demo fungsional mingguan dan akses langsung ke server staging.',
        },
        {
          step: '04',
          title: 'Serah Terima, Kode Sumber & Garansi',
          desc: 'Serah terima repositori Git penuh, dokumentasi API, deployment domain produksi, serta masa garansi teknis aktif.',
        },
      ]
    : [
        {
          step: '01',
          title: 'Discovery & Requirement Analysis',
          desc: 'Deep business analysis, database architecture mapping, and a clear Functional Specification Document (FSD) with zero guesswork.',
        },
        {
          step: '02',
          title: 'Interactive Prototype & UI/UX',
          desc: 'High-fidelity interactive Figma prototypes reviewed and approved before a single line of production code is written.',
        },
        {
          step: '03',
          title: 'Agile Sprint & Weekly Demo',
          desc: 'Modular iterative engineering with weekly functional demos and direct client access to the staging environment.',
        },
        {
          step: '04',
          title: 'Handover, Source Code & Warranty',
          desc: 'Full Git repository handover, API documentation, production cloud deployment, and active bug-fix warranty coverage.',
        },
      ];

  return (
    <section id="proses" className="py-20 bg-white border-t border-neutral-border">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-12">
          <span className="font-mono text-xs text-blue font-semibold uppercase tracking-wider block mb-2">
            {t.process_tag}
          </span>
          <h2 className="font-heading font-bold text-3xl sm:text-4xl text-navy tracking-tight">
            {t.process_title}
          </h2>
          <p className="text-neutral-muted text-base mt-2">
            {t.process_subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((st) => (
            <div
              key={st.step}
              className="p-6 rounded-2xl bg-ice border border-neutral-border flex flex-col justify-between hover:border-blue transition-all shadow-xs hover:shadow-md"
            >
              <div>
                <span className="font-mono text-2xl font-extrabold text-blue">{st.step}</span>
                <h3 className="font-heading font-bold text-lg text-navy mt-3">{st.title}</h3>
                <p className="text-neutral-muted text-xs mt-2 leading-relaxed">{st.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
