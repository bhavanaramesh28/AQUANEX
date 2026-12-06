export default function AnimatedWaterBackground({ dark = false }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {dark ? (
        <>
          <div className="absolute -top-32 -left-32 h-[420px] w-[420px] rounded-full bg-[#164E52]/35 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-[380px] w-[380px] rounded-full bg-[#B5F36D]/10 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #B5F36D 1px, transparent 1px), linear-gradient(to bottom, #B5F36D 1px, transparent 1px)",
              backgroundSize: "56px 56px",
            }}
          />
        </>
      ) : (
        <>
          <div className="absolute -top-24 right-0 h-[360px] w-[360px] rounded-full bg-[#EAF7F5] blur-3xl" />
          <div className="absolute bottom-0 left-64 h-[320px] w-[320px] rounded-full bg-[#B5F36D]/12 blur-3xl" />
        </>
      )}
    </div>
  );
}
