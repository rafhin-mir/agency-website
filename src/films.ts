import { getCollection } from 'astro:content';

export const films = (await getCollection('work')).sort((a, b) => a.data.order - b.data.order);
