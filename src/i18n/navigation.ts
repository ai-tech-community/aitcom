import { createNavigation } from "next-intl/navigation";
import { useLocale } from "next-intl";
import { guardSettingsNavigation } from "@/lib/communities/settings-navigation";
import { routing } from "./routing";

export const {
  Link,
  redirect,
  permanentRedirect,
  usePathname,
  useRouter: useIntlRouter,
  getPathname,
} = createNavigation(routing);

type IntlRouter = ReturnType<typeof useIntlRouter>;
const guardedRouters = new WeakMap<IntlRouter, IntlRouter>();

export function useRouter(): IntlRouter {
  const router = useIntlRouter();
  const locale = useLocale();
  const existing = guardedRouters.get(router);
  if (existing) return existing;

  // next-intl captures the underlying methods. Check the active draft guard
  // at call time, even if the calling component rendered before the edit.
  const guard =
    (navigate: IntlRouter["push"]): IntlRouter["push"] =>
    (href, options) =>
      guardSettingsNavigation(
        () =>
          getPathname({
            href,
            locale: options?.locale ?? locale,
            forcePrefix: options?.locale != null || undefined,
          }),
        () => navigate(href, options),
      );
  const guarded = {
    ...router,
    push: guard(router.push),
    replace: guard(router.replace),
  };
  guardedRouters.set(router, guarded);
  return guarded;
}
