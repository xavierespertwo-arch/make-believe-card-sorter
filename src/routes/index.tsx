import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Projeto vazio' },
    { name: 'description', content: 'Projeto sem conteúdo.' },
    { property: 'og:title', content: 'Projeto vazio' },
    { property: 'og:description', content: 'Projeto sem conteúdo.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <main aria-label="Projeto vazio" />,
});
