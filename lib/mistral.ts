import { MistralAIEmbeddings } from '@langchain/mistralai';

export const mistralEmbedding = new MistralAIEmbeddings({
  apiKey: process.env.MISTRAL_API_KEY!,
  model: 'mistral-embed',
});
