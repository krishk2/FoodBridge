import React from 'react';export default function StatusBadge({status='available'}){return <span className={`badge ${status}`}>{status}</span>}
