// Tiny hand-written line icons (24x24, stroke follows the text colour). No icon library needed.
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };

export const IconClass = () => (<svg {...base}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>);
export const IconCourses = () => (<svg {...base}><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11" /></svg>);
export const IconTimeline = () => (<svg {...base}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
export const IconWorkload = () => (<svg {...base}><path d="M5 20v-9M12 20V4M19 20v-6" /></svg>);
export const IconPlus = () => (<svg {...base}><path d="M12 5v14M5 12h14" /></svg>);
export const IconCheck = () => (<svg {...base}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></svg>);
export const IconUnconfirmed = () => (<svg {...base}><circle cx="12" cy="12" r="9" strokeDasharray="3 3" /><path d="M12 8v4.5M12 16h.01" /></svg>);
export const IconNotices = () => (<svg {...base}><path d="M4 10v4h3l9 5V5l-9 5zM19 9v6" /></svg>);
