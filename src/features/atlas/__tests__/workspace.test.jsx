import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AtlasProvider from '../AtlasContext';
import Atlas from '../../../pages/Atlas';
import Search from '../../../pages/Search';
import Sources from '../../../pages/Sources';
import Releases from '../../../pages/Releases';
import Categories from '../../../pages/Categories';
import Settings from '../../../pages/Settings';
import SeriesDetail from '../../../pages/SeriesDetail';

describe('one atlas experience across every data route',()=>{
  it.each([
    ['/search',<Search/>],
    ['/sources',<Sources/>],
    ['/releases',<Releases/>],
    ['/categories',<Categories/>],
    ['/settings',<Settings clearHistory={()=>{}}/>],
    ['/series/MAUR',<SeriesDetail onView={()=>{}}/>],
  ])('keeps %s inside the shared map shell with return context',(path,page)=>{
    const html=renderToStaticMarkup(<MemoryRouter initialEntries={[`${path}?region=MA&layer=income`]}><AtlasProvider><Atlas>{page}</Atlas></AtlasProvider></MemoryRouter>);
    expect(html).toContain('aria-label="Atlas research panel"');
    expect(html).toContain('aria-label="Atlas navigation"');
    expect(html).toContain('ECONOMIC');
    expect(html).toContain('aria-label="Close research panel"');
    expect(html).toContain('href="/?state=MA&amp;layer=income"');
    expect(html).not.toContain('class="bottom-nav');
  });
});

describe('return from charts to search', () => {
  const render = target => renderToStaticMarkup(
    <MemoryRouter initialEntries={[target]}><AtlasProvider><Atlas><div>Chart</div></Atlas></AtlasProvider></MemoryRouter>
  );
  it('shows a return link with the original query, mode and map context even while a chart loads', () => {
    const origin = '/search?q=inflation+since+2020&mode=keyword&region=MA&layer=income';
    const html = render('/series/CPIAUCSL?range=5Y&searchReturn=' + encodeURIComponent(origin));
    expect(html).toContain('Back to search results');
    expect(html).toContain('href="/search?q=inflation+since+2020&amp;mode=keyword&amp;region=MA&amp;layer=income"');
    expect(html).not.toContain('Back to map');
  });
  it.each(['/series/GDP', '/series/GDP?searchReturn=https://example.com', '/series/GDP?searchReturn=/settings'])('does not invent search history for %s', target => {
    expect(render(target)).not.toContain('Back to search results');
  });
});
