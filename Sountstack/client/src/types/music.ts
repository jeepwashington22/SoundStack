export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: string;
  color: string;
  category: string;
  audioUrl?: string | null;
  coverUrl?: string | null;
  providerUrl?: string | null;
  licenseUrl?: string | null;
  loop?: boolean;
}
