import { Fragment } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useMatches } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { divisionsQuery } from "@/queries";

const divisionRoute = "/_app/divisions/$divisionId";

/** Crumbs come from each route's `staticData.title`; the Spielklasse crumb switches class on the same tab. */
export function Breadcrumbs() {
  const matches = useMatches();
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const crumbs = matches.filter((match) => match.routeId === divisionRoute || match.staticData.title);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((match, index) => {
          const last = index === crumbs.length - 1;
          if (match.routeId === divisionRoute) {
            const current = divisions.find((d) => d.id === Number(match.params.divisionId));
            return (
              <Fragment key={match.id}>
                <BreadcrumbItem>
                  <DropdownMenu>
                    <DropdownMenuTrigger className="flex items-center gap-1 font-medium text-foreground">
                      {current?.name}
                      <ChevronDown className="size-3.5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {divisions.map((division) => (
                        <DropdownMenuItem
                          key={division.id}
                          render={<Link to="." params={{ divisionId: division.id }} />}
                        >
                          {division.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </BreadcrumbItem>
                {!last && <BreadcrumbSeparator />}
              </Fragment>
            );
          }
          return (
            <Fragment key={match.id}>
              <BreadcrumbItem>
                {last ? (
                  <BreadcrumbPage>{match.staticData.title}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link from={match.fullPath} to="." />}>
                    {match.staticData.title}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!last && <BreadcrumbSeparator />}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
