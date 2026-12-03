import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

import { HexMark } from "@/components/content/hex-mark";
import type { Project } from "@/content/projects";

/**
 * Gallery tile for a winning project. Sharp edge, espresso caption bar,
 * honey hover accents. Full description stays visible for touch; cards
 * stretch to equal height in the grid without clipping copy.
 */
export function ProjectCard({
  project,
  priority = false,
}: {
  project: Project;
  /** Eager-load cover for above-the-fold LCP cards. */
  priority?: boolean;
}) {
  return (
    <a
      href={project.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-full flex-col overflow-hidden border border-border bg-espresso transition-[border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-1 hover:border-honey hover:shadow-[4px_4px_0_0_var(--color-honey)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey"
    >
      <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-espresso">
        <Image
          src={project.image}
          alt={`${project.name} - Hack(H)er413 winning project`}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          priority={priority}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 border-t border-honey/25 bg-espresso px-4 py-3.5 text-cream">
        {project.award ? (
          <span className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-honey">
            <HexMark size="sm" tone="honey" />
            {project.award}
          </span>
        ) : (
          <HexMark size="sm" tone="honey" />
        )}
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-lg font-semibold tracking-tight text-cream">
            {project.name}
          </h3>
          <ArrowUpRight
            className="mt-1 size-4 shrink-0 text-honey/70 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-honey"
            aria-hidden="true"
          />
        </div>
        <p className="text-sm text-cream/75 text-pretty">{project.description}</p>
      </div>
    </a>
  );
}
