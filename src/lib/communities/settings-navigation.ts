type Guard = (href: string, navigate: () => void) => void;

let guard: Guard | undefined;

export function registerSettingsNavigationGuard(next: Guard) {
  guard = next;
  return () => {
    if (guard === next) guard = undefined;
  };
}

export function guardSettingsNavigation(
  resolveHref: () => string,
  navigate: () => void,
) {
  if (guard) guard(resolveHref(), navigate);
  else navigate();
}
