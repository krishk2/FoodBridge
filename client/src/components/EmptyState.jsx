import React from 'react';

export default function EmptyState({ title = 'Nothing here yet', description, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}

