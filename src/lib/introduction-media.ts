import type { ManualKind } from './manual-access';
import video from '@/assets/videos/tidrapport-introduktion-v2.mp4.asset.json';
import captions from '@/assets/videos/tidrapport-introduktion-v2.sv.vtt.asset.json';
import poster from '@/assets/videos/tidrapport-introduktion-v2-poster.png.asset.json';

export const introductionMedia = { source: video.url, captions: captions.url, poster: poster.url };

export interface ManualFilm {
  source: string;
  captions: string;
  poster?: string;
  heading: string;
  description: string;
}

/** The film shown at the top of each manual. A manual without a film shows only its text. */
export const manualFilms: Partial<Record<ManualKind, ManualFilm>> = {
  user: {
    ...introductionMedia,
    heading: 'Kom igång med Tidrapportering',
    description: 'En introduktion på mindre än tre minuter med svensk berättarröst och textning.',
  },
};
