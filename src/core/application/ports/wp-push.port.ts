export abstract class WpPushPort {
  abstract pushPost(title: string, content: string, status: string, featuredMediaId?: number, seoData?: any, categoryIds?: number[], tagIds?: number[]): Promise<any>;
  abstract uploadImage(imageUrl: string): Promise<{ id: number, url: string }>;
  abstract createOrGetCategory(name: string): Promise<number>;
  abstract createOrGetTag(name: string): Promise<number>;
}
