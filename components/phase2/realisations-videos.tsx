import "@/components/landing/landing.css";
import { H2 } from "@/components/landing/ui";
import { realisationsVideos } from "@/lib/content/phase3";
import { YoutubeVideoCard } from "@/components/ui/youtube-video-card";

export function RealisationsVideos() {
  return (
    <section className="lp-night bg-[#0b1730] text-white" aria-labelledby="videos">
      <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24">
        <h2 id="videos" className={H2}>
          Filmé <em>sur place.</em>
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:mt-14 lg:grid-cols-3">
          {realisationsVideos.map((video) => (
            <li key={video.id} className="max-lg:last:odd:hidden">
              <div className="overflow-hidden rounded-[20px] sm:rounded-[28px]">
                <YoutubeVideoCard youtubeUrl={video.youtubeUrl ?? ""} title={video.title} aspect="aspect-[9/16] lg:aspect-[3/4]" />
              </div>
              <p className="mt-4 text-base font-semibold sm:text-xl">{video.title}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
