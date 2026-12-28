export default function OlympicRings({size=26}:{size?:number}){
 return <svg viewBox="0 0 52 29" width={size} height={Math.round(size*29/52)} aria-hidden="true" fill="none" strokeWidth="2.6" strokeLinecap="round">
  <circle cx="10" cy="10" r="8" stroke="#0085c7"/>
  <circle cx="26" cy="10" r="8" stroke="#111820"/>
  <circle cx="42" cy="10" r="8" stroke="#df2537"/>
  <circle cx="18" cy="19" r="8" stroke="#efb514"/>
  <circle cx="34" cy="19" r="8" stroke="#169d51"/>
  <path d="M17.7 8.2a8 8 0 0 1-.3 4.4" stroke="#0085c7"/>
  <path d="M33.7 8.2a8 8 0 0 1-.3 4.4" stroke="#111820"/>
 </svg>
}
