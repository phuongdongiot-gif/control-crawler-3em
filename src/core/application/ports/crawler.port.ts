import { PostEntity } from '../../domain/entities/post.entity';
export abstract class CrawlerPort {
  abstract crawlAllPosts(): Promise<PostEntity[]>;
  abstract crawlPostById(id: number): Promise<PostEntity>;
  abstract getCrawledData(): PostEntity[];
}
