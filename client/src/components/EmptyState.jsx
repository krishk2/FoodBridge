import React from 'react';export default function EmptyState({title='Nothing here yet',children}){return <div className="empty"><strong>{title}</strong>{children&&<p>{children}</p>}</div>}
