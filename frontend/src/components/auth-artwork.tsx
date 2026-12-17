export function AuthArtwork() {
  return (
    <div
      className="pointer-events-none absolute inset-0 flex select-none items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(112,193,255,0.55)_0%,rgba(112,193,255,0.22)_34%,rgba(236,236,234,0)_68%)]" />
      <div className="absolute top-1/2 left-1/2 h-[min(78vw,540px)] w-[min(78vw,540px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#0b62a8]/15" />
      <div className="absolute top-1/2 left-1/2 h-[min(60vw,400px)] w-[min(60vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#70c1ff]/50" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-[#ececea] lg:hidden" />

      <img
        src="/kucing-laptop.webp"
        alt=""
        width={271}
        height={270}
        fetchPriority="high"
        decoding="async"
        className="relative z-10 h-auto w-[min(48vw,180px)] max-w-full select-none drop-shadow-[0_18px_22px_rgba(21,41,85,0.14)] sm:w-[220px] lg:w-[min(28vw,340px)]"
      />
    </div>
  )
}
