"use client";

type BannerProps = {
  title?: string;
  subtitle?: string;
  bgImage?: string;
  bgColor?: string;
  overlayColor?: string;
  gradient?: string;
};

export default function BannerSection({
  title,
  subtitle,
  bgImage,
}: BannerProps) {
  return (
    <section
      className="relative flex min-h-[220px] w-full items-center justify-center bg-blush bg-cover bg-center px-4 py-16 text-center"
      style={bgImage ? { backgroundImage: `url(${bgImage})` } : undefined}
    >
      {bgImage && <div className="absolute inset-0 bg-secondary/35" />}
      <div className="relative z-10 mx-auto max-w-3xl">
        {title && (
          <h1 className={`font-heading text-3xl font-bold uppercase tracking-wide md:text-4xl ${bgImage ? "text-white" : "text-foreground"}`}>
            {title}
          </h1>
        )}
        {subtitle && (
          <p className={`mt-3 text-sm ${bgImage ? "text-white/90" : "text-muted-foreground"}`}>
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
