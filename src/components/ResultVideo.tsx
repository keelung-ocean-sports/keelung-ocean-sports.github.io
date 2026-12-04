import { Icon } from "./Icon";

/**
 * 年度成果影片播放器。
 * - 站內 .mp4（/media/...）或其他 https 影片檔：用 <video> 直接播放，preload="none" 不先下載。
 * - YouTube 連結：嵌入 youtube-nocookie 播放器。
 * - 其他網址（例如 Google Drive 分享頁）：顯示「觀看影片」按鈕另開分頁。
 * 封面圖預設用影片同檔名的 .jpg（例如 x.mp4 → x.jpg）。
 */
export function ResultVideo({ url, title, poster, credit }: { url: string; title: string; poster?: string; credit?: string }) {
  const isFile = /\.(mp4|webm)(\?.*)?$/i.test(url);
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/);
  const posterSrc = poster ?? (isFile ? url.replace(/\.(mp4|webm)(\?.*)?$/i, ".jpg") : undefined);

  if (!isFile && !yt) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn-teal">
        <Icon name="play" className="h-4 w-4" />觀看{title}
      </a>
    );
  }

  return (
    <figure>
      <div className="overflow-hidden rounded-3xl bg-black shadow-xl ring-1 ring-deep/10">
        {yt ? (
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${yt[1]}`}
            title={title}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <video
            className="aspect-video w-full bg-black"
            controls
            playsInline
            preload="none"
            poster={posterSrc}
            aria-label={title}
          >
            <source src={url} type="video/mp4" />
            您的瀏覽器無法播放影片，請<a href={url}>下載影片</a>觀看。
          </video>
        )}
      </div>
      {credit ? <figcaption className="mt-3 text-[13px] leading-6 text-ink-soft">{credit}</figcaption> : null}
    </figure>
  );
}
