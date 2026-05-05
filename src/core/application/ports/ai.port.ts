export abstract class AiPort {
  abstract rewriteContent(content: string, title: string, oldSeoData?: any): Promise<{newTitle: string, newContent: string, seoTitle: string, seoDescription: string}>;
}
