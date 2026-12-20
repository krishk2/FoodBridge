import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Clock, Utensils } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { formatCategory, formatTag, timeLeft } from '../utils/format.js';

export default function ListingCard({ listing: l }) {
  const remaining = timeLeft(l.expiresAt);
  const isUrgent = remaining === 'Expired' || remaining.endsWith('m left') || remaining.endsWith('h left');
  const isNonVeg = l.foodType === 'non_veg';

  return (
    <Link className="card listing-card" to={`/listings/${l._id}`}>
      <div className="card-top">
        <div className="card-kind">
          <span
            className={`food-mark ${isNonVeg ? 'non-veg' : 'veg'}`}
            title={isNonVeg ? 'Non-Veg' : 'Veg'}
            aria-label={isNonVeg ? 'Non-Veg' : 'Veg'}
          />
          <span className="category">
            {l.mealSlot ? formatTag(l.mealSlot) : formatCategory(l.category)}
          </span>
        </div>
        <StatusBadge status={l.status} />
      </div>
      <h3>{l.title}</h3>
      <p>{l.description}</p>
      {l.donor?.orgName && <div className="mess-label">{l.donor.orgName}</div>}
      <div className="meta">
        <span>
          <MapPin size={14} />
          {l.city}
        </span>
        <span>
          <Utensils size={14} />
          {l.estimatedMeals} meals
        </span>
        <span className={isUrgent && l.status === 'available' ? 'urgent' : ''}>
          <Clock size={14} />
          {l.status === 'completed' ? 'Rescued' : remaining}
        </span>
      </div>
    </Link>
  );
}
