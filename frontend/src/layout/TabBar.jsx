import { NavLink } from "react-router-dom";
import { NAV } from "./navConfig.js";

/** Phone bottom tab bar. */
export default function TabBar({ role }) {
  return (
    <nav
      className="hidden max-md:flex fixed bottom-0 inset-x-0 z-10 overflow-x-auto [scrollbar-width:none] gap-1 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] bg-paper-sunken border-t border-ink"
      aria-label="التنقل السفلي"
    >
      {(NAV[role] || []).map(([to, , end, short]) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex-1 shrink-0 basis-[4.75rem] min-w-max grid place-items-center text-center min-h-13 px-2.5 rounded-pill no-underline text-[clamp(0.75rem,2.5vw,0.8125rem)] font-medium whitespace-nowrap transition-colors
            ${isActive ? "bg-accent text-accent-ink" : ""}`
          }
        >
          {short}
        </NavLink>
      ))}
    </nav>
  );
}
