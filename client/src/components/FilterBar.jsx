import React from 'react';
import { categories, tags, sortOptions } from '../utils/constants.js';
import { formatTag } from '../utils/format.js';

export default function FilterBar({ filters, onChange, onReset }) {
  const hasFilters = Boolean(
    filters.search ||
      filters.city ||
      filters.category ||
      filters.dietary ||
      filters.expiringSoon ||
      (filters.sort && filters.sort !== 'expiry'),
  );

  return (
    <div className="filterbar" role="search" aria-label="Filter food listings">
      <input
        className="search"
        type="search"
        placeholder="Search title or description..."
        value={filters.search}
        onChange={(e) => onChange({ search: e.target.value })}
      />
      <input
        type="text"
        placeholder="City"
        aria-label="Filter by city"
        value={filters.city}
        onChange={(e) => onChange({ city: e.target.value })}
      />
      <select
        aria-label="Filter by category"
        value={filters.category}
        onChange={(e) => onChange({ category: e.target.value })}
      >
        <option value="">All categories</option>
        {Object.entries(categories).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter by dietary tag"
        value={filters.dietary}
        onChange={(e) => onChange({ dietary: e.target.value })}
      >
        <option value="">Any diet</option>
        {tags.map((tag) => (
          <option key={tag} value={tag}>
            {formatTag(tag)}
          </option>
        ))}
      </select>
      <select
        aria-label="Sort listings"
        value={filters.sort}
        onChange={(e) => onChange({ sort: e.target.value })}
      >
        {sortOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <label className="filter-check">
        <input
          type="checkbox"
          checked={Boolean(filters.expiringSoon)}
          onChange={(e) => onChange({ expiringSoon: e.target.checked })}
        />
        Expiring soon
      </label>
      {hasFilters && (
        <button type="button" className="textlink" onClick={onReset}>
          Clear
        </button>
      )}
    </div>
  );
}

