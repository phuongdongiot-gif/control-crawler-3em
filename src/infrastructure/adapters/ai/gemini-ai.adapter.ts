import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { AiPort } from '../../../core/application/ports/ai.port';

@Injectable()
export class GeminiAiAdapter implements AiPort {
  private readonly logger = new Logger(GeminiAiAdapter.name);
  private readonly openai: OpenAI;
  private readonly isUsingOpenAI: boolean;

  constructor(private configService: ConfigService) {
    const openaiKey = this.configService.get<string>('OPENAI_API_KEY');
    
    // Khởi tạo OpenAI
    this.openai = new OpenAI({ apiKey: openaiKey });
    this.isUsingOpenAI = !!openaiKey && openaiKey.startsWith('sk-');
  }

  async rewriteContent(content: string, title: string, oldSeoData?: any): Promise<{newTitle: string, newContent: string, seoTitle: string, seoDescription: string}> {
    try {
      this.logger.log(`Đang dùng AI xử lý: \${title}...`);
      const prompt = `Bạn là chuyên gia SEO. Hãy viết lại tiêu đề và nội dung bài viết HTML. Giữ nguyên cấu trúc thẻ HTML và hình ảnh. Chỉ trả về chuỗi JSON với định dạng {"newTitle": "...", "newContent": "...", "seoTitle": "...", "seoDescription": "..."}. Không kèm thẻ markdown hay text nào khác.
Tiêu đề cũ: \${title}
Mô tả SEO cũ: \${oldSeoData?.description || ''}
Nội dung HTML: \${content}`;
      
      let result = '{}';

      if (this.isUsingOpenAI) {
        // Dùng OpenAI GPT-4o-mini
        const response = await this.openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
        });
        result = response.choices[0]?.message?.content || '{}';
      } else {
        throw new Error('Không tìm thấy OPENAI_API_KEY (sk-...) hợp lệ trong .env');
      }
      
      result = result.replace(/```json/gi, '').replace(/```/g, '').trim();
      
      const parsed = JSON.parse(result);
      return {
        newTitle: parsed.newTitle || title,
        newContent: parsed.newContent || content,
        seoTitle: parsed.seoTitle || oldSeoData?.title || title,
        seoDescription: parsed.seoDescription || oldSeoData?.description || '',
      };
    } catch (error) {
      this.logger.error('Lỗi khi gọi AI:', error.message);
      return { newTitle: title, newContent: content, seoTitle: title, seoDescription: '' };
    }
  }
}
