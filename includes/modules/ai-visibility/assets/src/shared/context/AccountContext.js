/**
 * Plan rules and the free-plan upsell, shared app-wide.
 *
 * @since 1.0.284
 */

/**
 * WordPress dependencies
 */
import { createContext, useContext } from '@wordpress/element'

// Without GET /me data everything is allowed; the backend still enforces the plan.
export const DEFAULT_ACCOUNT = {
	plan: null,
	capabilities: null,
	isFree: false,
	freeCheck: null,
	notices: {},
	can: () => true,
	openUpsell: () => {},
	markNotice: () => {},
}

const AccountContext = createContext( DEFAULT_ACCOUNT )

export const AccountProvider = AccountContext.Provider

export const useAccountContext = () => useContext( AccountContext )

// The backend refused for plan reasons (e.g. the plan changed after page load).
export const isPlanLimitError = ( err ) => 'aiv_plan_limit' === err?.code
