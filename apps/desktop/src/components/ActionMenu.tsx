import { Fragment, type ReactElement, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/utils/cn";

export interface Action {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
  separated?: boolean;
}

/** Leave out actions that don't apply with `cond && {...}`. */
export type Actions = (Action | false | undefined)[];
const usable = (actions: Actions) => actions.filter((action): action is Action => !!action);

export function ContextActions({
  actions,
  render,
  children,
}: {
  actions: Actions;
  render?: ReactElement;
  children: ReactNode;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger render={render}>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {usable(actions).map((action) => (
          <Fragment key={action.label}>
            {action.separated && <ContextMenuSeparator />}
            <ContextMenuItem
              variant={action.destructive ? "destructive" : "default"}
              disabled={action.disabled}
              onClick={action.onSelect}
            >
              {action.label}
            </ContextMenuItem>
          </Fragment>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function DropdownItems({ actions }: { actions: Actions }) {
  return (
    <>
      {usable(actions).map((action) => (
        <Fragment key={action.label}>
          {action.separated && <DropdownMenuSeparator />}
          <DropdownMenuItem
            variant={action.destructive ? "destructive" : "default"}
            disabled={action.disabled}
            onClick={action.onSelect}
          >
            {action.label}
          </DropdownMenuItem>
        </Fragment>
      ))}
    </>
  );
}

export function MoreActions({ actions, label, className }: { actions: Actions; label: string; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-xs" aria-label={label} className={cn(className)} />}
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownItems actions={actions} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MenuButton({
  actions,
  children,
  variant = "outline",
  label,
}: {
  actions: Actions;
  children: ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  label?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant={variant} size={label ? "icon" : "default"} aria-label={label} />}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownItems actions={actions} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
