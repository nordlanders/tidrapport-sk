import { useState } from 'react';

interface IntroductionVideoProps {
  source: string;
  captions: string;
  poster?: string;
  label?: string;
}

/** Native video controls provide keyboard playback, volume, captions and fullscreen. */
export function IntroductionVideo({ source, captions, poster, label = 'Introduktionsfilm för Tidrapportering' }: IntroductionVideoProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col gap-[var(--sk-spacing-12)]">
      <video
        aria-label={label}
        className="w-full"
        controls
        playsInline
        preload="metadata"
        poster={poster}
        onError={() => setFailed(true)}
      >
        <source src={source} type="video/mp4" />
        <track kind="captions" src={captions} srcLang="sv" label="Svenska" default />
        Din webbläsare kan inte spela filmen. Läs instruktionerna i manualen nedan.
      </video>
      {failed && <p role="alert" className="text-small text-dark-secondary">Filmen kunde inte spelas. Ladda om sidan eller läs instruktionerna i manualen.</p>}
    </div>
  );
}