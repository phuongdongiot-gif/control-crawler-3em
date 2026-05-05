export class PostEntity {
  originId: number;
  title: string;
  slug: string;
  content: string;
  thumbnail: string | null;
  publishDate: string;
  seoData: any;
  contentImages: string[];
  categoryNames?: string[];
  tagNames?: string[];
  focusKeyword?: string;
}
