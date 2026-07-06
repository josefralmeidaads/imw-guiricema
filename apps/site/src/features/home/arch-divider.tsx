/** Divisor em arco entre o hero/marquee e a seção de eventos — mesmo path do mockup. */
export function ArchDivider() {
  return (
    <div className="flex bg-ink leading-[0]" aria-hidden="true">
      <svg
        viewBox="0 0 1200 60"
        preserveAspectRatio="none"
        className="block h-auto w-full"
      >
        <path
          d="M0,60 L0,30 Q100,0 200,30 T400,30 T600,30 T800,30 T1000,30 T1200,30 L1200,60 Z"
          fill="#F7F1E3"
        />
      </svg>
    </div>
  )
}
