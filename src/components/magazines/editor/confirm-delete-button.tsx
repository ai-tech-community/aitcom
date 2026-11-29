"use client";

import { Ellipsis } from "lucide-react";
import { useRef, useState } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * A destructive action that asks first. The parent owns the mutation;
 * this only confirms.
 */
export function ConfirmDeleteButton({
  id,
  label,
  title,
  description,
  confirmLabel,
  cancelLabel,
  pending,
  onConfirm,
  menuLabel,
}: {
  id?: string;
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  menuLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const openingDialog = useRef(false);
  return (
    <>
      {menuLabel ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              id={id}
              ref={menuTrigger}
              type="button"
              variant="ghost"
              size="icon-sm"
              className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8"
              aria-label={menuLabel}
            >
              <Ellipsis aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="motion-reduce:animate-none"
            onCloseAutoFocus={(event) => {
              if (openingDialog.current) event.preventDefault();
            }}
          >
            <DropdownMenuItem
              variant="destructive"
              className="min-h-11 sm:min-h-8"
              onSelect={() => {
                openingDialog.current = true;
                setOpen(true);
              }}
            >
              {label}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Button
          id={id}
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={() => setOpen(true)}
        >
          {label}
        </Button>
      )}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent
          onCloseAutoFocus={
            menuLabel
              ? (event) => {
                  event.preventDefault();
                  openingDialog.current = false;
                  menuTrigger.current?.focus();
                }
              : undefined
          }
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>
              {cancelLabel}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
