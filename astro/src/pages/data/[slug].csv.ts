import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { csv } from '../../site';

export async function getStaticPaths() {
  return (await getCollection('datasets')).map((d) => ({ params: { slug: d.id } }));
}

export const GET: APIRoute = ({ params }) => new Response(csv(params.slug as string));
