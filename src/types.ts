export interface BookPage { left: string; right: string }
export type BookStatus = 'published' | 'incoming' | 'new' | 'draft';

export interface BookMeta {
  id: string;
  title: string;
  slug: string;
  coverUrl: string;
  synopsis: string;
  genreTags: string[];
  status: BookStatus;
  pageCount: number;
  hasPdf?: boolean;
  buyUrl?: string;
  source: 'seed' | 'custom';
  reads?: number;
  createdAt: number;
  updatedAt: number;
}
export interface Book extends BookMeta { pages: BookPage[]; pdfUrl?: string }

export interface Post {
  id: string; authorName: string; content: string; tag: string;
  likes: number; liked?: boolean; createdAt: number;
}
export interface Reply {
  id: string; postId: string; authorName: string; content: string; createdAt: number;
}
export interface SiteConfig {
  pageName: string;
  tagline: string;
  bannerText: string;
  featuredBookId: string;
  paypalUrl: string;
  supportText: string;
}
export const DEFAULT_CONFIG: SiteConfig = {
  pageName: 'MonroeAfterDark',
  tagline: 'Dark Fantasy, Gritty Noir & Sensual Romance',
  bannerText: 'Step into a sanctuary of velvet, rain, and forbidden desire. Where shadows bite and passion leaves marks.',
  featuredBookId: 'devils-desire',
  paypalUrl: '',
  supportText: 'Every story here is free to read. If a tale kept you up past midnight, a small tip keeps new ones coming.',
};
export const POST_TAGS = ["What's New", 'Incoming', 'Published', 'Open Thread'] as const;
