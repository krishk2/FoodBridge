import React from 'react';

export default function ImpactStats({ stats = {}, items, compact = false }) {
  const rows = items || [
    ['Meals rescued', stats.estimatedMealsSaved || 0],
    ['Food partners', stats.activeDonors || 0],
    ['Ready to collect', stats.activeAvailableListings || 0],
    ['CO₂e prevented', `${stats.co2ePreventedKg || 0} kg`],
  ];

  return (
    <section className={`stats ${compact ? 'compact' : ''}`}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
    </section>
  );
}

