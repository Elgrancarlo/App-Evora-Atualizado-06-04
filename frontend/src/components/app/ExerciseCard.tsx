"use client";

interface ExerciseCardProps {
  name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  video_url: string | null;
  order_index: number;
}

function getYouTubeEmbedUrl(url: string | null): string | null {
  if (!url) return null;
  const match = url.match(/[?&]v=([^&]+)/);
  if (match) return `https://www.youtube.com/embed/${match[1]}`;
  const shortMatch = url.match(/youtu\.be\/([^?]+)/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  return null;
}

export default function ExerciseCard({ name, sets, reps, rest_seconds, video_url, order_index }: ExerciseCardProps) {
  const embedUrl = getYouTubeEmbedUrl(video_url);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden mb-4">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10">
        <span className="text-xs text-[#1086ad] font-semibold uppercase tracking-widest">
          Exercício {order_index + 1}
        </span>
        <h3 className="text-white font-semibold text-lg mt-1" style={{ fontFamily: "var(--font-condensed, sans-serif)" }}>
          {name}
        </h3>
      </div>

      {/* Video */}
      <div className="w-full bg-black/40" style={{ aspectRatio: "16/9" }}>
        {embedUrl ? (
          <iframe
            src={embedUrl}
            title={name}
            className="w-full h-full"
            allowFullScreen
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center min-h-[160px]">
            <div className="text-center">
              <div className="text-4xl mb-2">&#9654;</div>
              <p className="text-[#9ba3c0] text-sm">Vídeo não disponível</p>
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="px-5 py-4 flex gap-3 flex-wrap">
        <span className="px-3 py-1 rounded-full bg-[#1086ad]/20 border border-[#1086ad]/40 text-[#1086ad] text-sm font-semibold">
          {sets} séries
        </span>
        <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#dfdecf] text-sm">
          {reps} reps
        </span>
        <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#9ba3c0] text-sm">
          {rest_seconds}s descanso
        </span>
      </div>
    </div>
  );
}
