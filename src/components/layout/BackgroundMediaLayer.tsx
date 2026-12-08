"use client";

export function BackgroundMediaLayer() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Background Poster / Moving subtle animation */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-1000"
        style={{
          backgroundImage: "url(/media/hero-poster.svg)",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",
        }}
      />

      {/* Subtle organic light motion with orange glints using pure CSS keyframes */}
      <div className="absolute inset-0 opacity-40 mix-blend-screen overflow-hidden">
        <div className="absolute -top-[40%] -left-[20%] w-[140%] h-[140%] rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(246,67,2,0.08)_0%,transparent_60%)] animate-[drift_25s_infinite_alternate_ease-in-out]" />
        <div className="absolute top-[20%] right-[-10%] w-[80%] h-[80%] rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.03)_0%,transparent_50%)] animate-[drift2_35s_infinite_alternate_ease-in-out]" />
      </div>

      {/* Absolute black veil at 30% */}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  );
}
