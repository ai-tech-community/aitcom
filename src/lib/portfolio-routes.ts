/** Explore every member's portfolio. Locale-less, like every href here. */
export const PORTFOLIOS_HREF = "/portfolio";

/** The signed-in member's own portfolio, wherever it lives. */
export const MY_PORTFOLIO_HREF = "/portfolio/me";

export function portfolioHref(ownerId: string): string {
  return `${PORTFOLIOS_HREF}/${encodeURIComponent(ownerId)}`;
}

export function portfolioPieceAnchor(pieceId: string): string {
  return `piece-${pieceId}`;
}

export function portfolioPieceHref(ownerId: string, pieceId: string): string {
  return `${portfolioHref(ownerId)}#${portfolioPieceAnchor(pieceId)}`;
}

/** What a guest was about to do when sign-in interrupted them. */
export interface PortfolioIntent {
  /** Open the inquiry for this piece. */
  ask?: string;
  /** Open the editor for a new piece. */
  add?: boolean;
}

/** Query parameters a portfolio page reads. */
export interface PortfolioSearchParams {
  hire?: string | string[];
  page?: string | string[];
  ask?: string | string[];
  add?: string | string[];
}

const ASK_PARAM = "ask";
const ADD_PARAM = "add";
export const PORTFOLIO_INTENT_PARAMS = [ASK_PARAM, ADD_PARAM] as const;

export function readPortfolioIntent(
  params: PortfolioSearchParams,
): PortfolioIntent {
  return {
    ...(typeof params.ask === "string" && params.ask && { ask: params.ask }),
    ...(params.add === "1" && { add: true }),
  };
}

export function portfolioIntentParams(
  intent: PortfolioIntent,
): Record<string, string> {
  return {
    ...(intent.ask && { [ASK_PARAM]: intent.ask }),
    ...(intent.add && { [ADD_PARAM]: "1" }),
  };
}
