import { videosList, videosPageContent } from "@/lib/content/phase3";
import { YoutubeVideoCard } from "@/components/ui/youtube-video-card";

const clips = videosList.filter((video) => video.youtubeUrl);
const films = videosList.filter((video) => video.videoSrc);

export function VideosGrid() {
  return (
    <section className="mx-auto max-w-[1400px] px-6 py-12 md:px-12 md:py-20" aria-label="Nos vidéos">
      <ul className="grid gap-x-6 gap-y-10 md:grid-cols-3">
        {films.map((video) => (
          <li key={video.id}>
            <video src={video.videoSrc} poster={video.poster} controls playsInline preload="none" aria-label={video.title} className="aspect-[4/3] w-full rounded-[28px] bg-[#0b1730] object-cover" />
            <h2 className="mt-4 text-2xl font-bold tracking-tight">{video.title}</h2>
            <p className="mt-1 text-lg text-[#475467]">{video.description}</p>
          </li>
        ))}
      </ul>
      <h2 className="lp-serif mt-16 text-4xl leading-[1.05] sm:text-5xl">
        En <em>intervention.</em>
      </h2>
      <ul className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-5">
        {clips.map((video) => (
          <li key={video.id} className="overflow-hidden rounded-[20px] max-lg:last:odd:hidden sm:rounded-[28px]">
            <YoutubeVideoCard youtubeUrl={video.youtubeUrl ?? ""} title={video.title} aspect="aspect-[9/16]" />
          </li>
        ))}
      </ul>
      <a href={videosPageContent.youtubeChannelUrl} target="_blank" rel="noreferrer" className="btn-primary mt-10">
        Voir toute la chaîne YouTube
      </a>
    </section>
  );
}
