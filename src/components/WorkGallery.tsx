'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePortfolio } from '@/components/PortfolioContext';
import {
  filterProjects,
  getCategoryCounts,
  type CategoryFilter,
} from '@/lib/portfolioLogic';
import { ProjectCard } from '@/components/ProjectCard';
import { ProjectSpiralShowcase } from '@/components/ProjectSpiralShowcase';
import { Reveal } from '@/components/Reveal';

export function WorkGallery() {
  const { data } = usePortfolio();
  const { PROJECT_CATEGORIES, PROJECTS } = data;
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<'spiral' | 'grid'>('spiral');

  const categoryCounts = useMemo(() => getCategoryCounts(PROJECTS), [PROJECTS]);
  const filteredProjects = useMemo(
    () => filterProjects(PROJECTS, activeCategory, searchQuery),
    [PROJECTS, activeCategory, searchQuery]
  );
  const filteredLiveProjects = useMemo(
    () =>
      filteredProjects.filter((p) => Boolean(p.liveUrl && /^https?:\/\//i.test(p.liveUrl.trim()))),
    [filteredProjects]
  );
  const filteredNonWebProjects = useMemo(
    () =>
      filteredProjects.filter(
        (p) => !(p.liveUrl && /^https?:\/\//i.test(p.liveUrl.trim()))
      ),
    [filteredProjects]
  );
  const isFiltering = activeCategory !== 'All' || searchQuery.trim().length > 0;

  const handleCategoryChange = (category: CategoryFilter) => {
    setActiveCategory(category);
    const nextFiltered = filterProjects(PROJECTS, category, searchQuery);
    const hasLive = nextFiltered.some((p) => Boolean(p.liveUrl));
    if (!hasLive && layoutMode === 'spiral') {
      setLayoutMode('grid');
    }
  };

  const resetFilters = () => {
    setActiveCategory('All');
    setSearchQuery('');
  };

  return (
    <>
      {/* Filter Tabs, View Switcher & Search Toolbar */}
      <section aria-label="Filter and search projects" className="py-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Project categories"
            className="flex flex-wrap items-center gap-1.5"
          >
            {PROJECT_CATEGORIES.map((category) => {
              const selected = activeCategory === category;
              const count = categoryCounts[category];
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleCategoryChange(category)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-[#1A1A1A] text-white dark:bg-[#F0F0EE] dark:text-[#0A0A0A]'
                      : 'border border-black/[0.09] dark:border-white/[0.11] text-[#666666] dark:text-[#9A9A96] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] hover:border-[#1A1A1A]/50 dark:hover:border-[#F0F0EE]/50'
                  }`}
                >
                  <span>{category}</span>
                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            {/* Spiral / Grid View Switcher */}
            <div
              role="tablist"
              aria-label="Gallery layout view"
              className="inline-flex h-9 items-center self-start rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-[#F5F5F4] dark:bg-[#141413] p-0.5 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={layoutMode === 'spiral'}
                onClick={() => setLayoutMode('spiral')}
                className={`inline-flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === 'spiral'
                    ? 'bg-[#1A1A1A] text-white dark:bg-[#F0F0EE] dark:text-[#0A0A0A]'
                    : 'text-[#666666] dark:text-[#9A9A96] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE]'
                }`}
              >
                3D Spiral
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={layoutMode === 'grid'}
                onClick={() => setLayoutMode('grid')}
                className={`inline-flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === 'grid'
                    ? 'bg-[#1A1A1A] text-white dark:bg-[#F0F0EE] dark:text-[#0A0A0A]'
                    : 'text-[#666666] dark:text-[#9A9A96] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE]'
                }`}
              >
                Grid
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <label htmlFor="project-search" className="sr-only">
                Search projects by title, category, or technology
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#666666] dark:text-[#9A9A96]"
                aria-hidden="true"
              />
              <input
                id="project-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search projects or stack..."
                className="h-9 w-full rounded-full border border-black/[0.09] dark:border-white/[0.11] bg-transparent pl-9 pr-8 text-[12.5px] text-[#1A1A1A] dark:text-[#F0F0EE] placeholder:text-[#666666]/75 dark:placeholder:text-[#9A9A96]/75 focus:border-[#1A1A1A] dark:focus:border-[#F0F0EE] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center text-[#666666] dark:text-[#9A9A96] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11.5px] text-[#666666] dark:text-[#9A9A96]">
          <p aria-live="polite" className="tabular-nums">
            Showing {filteredProjects.length} of {PROJECTS.length} projects
            {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
            {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ''}
          </p>
          {isFiltering && (
            <button
              type="button"
              onClick={resetFilters}
              className="underline underline-offset-4 hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* 3D Looping Spiral Showcase, Asymmetric Project Grid, or Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="my-10 rounded-2xl border border-[#EAEAEA] dark:border-[#222220] px-8 py-14 text-center space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase text-[#1A1A1A] dark:text-[#F0F0EE]">
            No projects match your current filter.
          </h2>
          <p className="text-[13px] text-[#666666] dark:text-[#9A9A96]">
            Try searching for a different technology like Next.js, JavaFX, C++, or Flutter, or reset
            to view the complete portfolio.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-9 items-center rounded-full bg-[#1A1A1A] dark:bg-[#F0F0EE] px-5 text-[12px] font-medium text-white dark:text-[#0A0A0A] hover:opacity-85 transition-opacity cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      ) : layoutMode === 'spiral' ? (
        <div className="space-y-12 pb-14">
          <ProjectSpiralShowcase
            projects={filteredLiveProjects}
            sectionIndex="3D"
            heading={activeCategory === 'All' ? 'Live Web Showcase' : activeCategory}
            yearRange="Live URLs"
            enableScrollRunway={false}
            showModeToggle={false}
            initialMode="spiral"
            onModeChange={(next) => {
              if (next === 'list') {
                setLayoutMode('grid');
              }
            }}
          />

          {filteredNonWebProjects.length > 0 && (
            <section
              aria-label="Desktop and mobile engineering systems"
              className="pt-8 border-t border-[#EAEAEA] dark:border-[#222220]"
            >
              <div className="mb-8 flex items-end justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-[#666666] dark:text-[#9A9A96]">
                    Native Systems · {filteredNonWebProjects.length} Projects
                  </p>
                  <h2 className="font-display text-[22px] sm:text-[26px] font-bold uppercase tracking-tight text-[#1A1A1A] dark:text-[#F0F0EE]">
                    Desktop &amp; Mobile Engineering
                  </h2>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                {filteredNonWebProjects.map((project, index) => (
                  <Reveal key={project.id} delay={index * 0.04}>
                    <ProjectCard project={project} />
                  </Reveal>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <section aria-label="Project gallery" className="pb-14">
          <div className="grid grid-cols-1 gap-x-10 gap-y-14 lg:grid-cols-12">
            {filteredProjects.map((project, index) => {
              const pairIndex = Math.floor(index / 2);
              const isFirstInPair = index % 2 === 0;
              const isWide =
                filteredProjects.length >= 4
                  ? pairIndex % 2 === 0
                    ? isFirstInPair
                    : !isFirstInPair
                  : false;

              const spanClass =
                filteredProjects.length === 1
                  ? 'lg:col-span-8'
                  : filteredProjects.length < 4
                  ? 'lg:col-span-6'
                  : isWide
                  ? 'lg:col-span-7'
                  : 'lg:col-span-5';

              const aspectClass =
                project.heroImage.aspect === 'portrait'
                  ? 'aspect-[4/3]'
                  : isWide
                  ? 'aspect-[16/10]'
                  : 'aspect-[4/3]';

              return (
                <Reveal key={project.id} delay={(index % 2) * 0.04} className={spanClass}>
                  <ProjectCard project={project} aspectClass={aspectClass} />
                </Reveal>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
