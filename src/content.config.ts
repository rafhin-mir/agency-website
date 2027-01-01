import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/work' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      description: z.string().refine((s) => s.split(/\s+/).length < 20, 'Keep the description under 20 words'),
      brand: z.string().default(''),
      category: z.string().min(1),
      type: z.enum(['spec', 'commissioned']),
      year: z.number(),
      order: z.number(),
      poster: image(),
      loop: z.string(),
      filmUrl: z.string(),
      idea: z.string(),
      approach: z.string(),
      frames: z.array(image()).min(4).max(8),
      credits: z.array(z.object({ role: z.string(), name: z.string() })),
    }),
});

export const collections = { work };
