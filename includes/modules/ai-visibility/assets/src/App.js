/**
 * AI Visibility — top-level app shell.
 *
 * @since 1.0.273
 */

/**
 * WordPress dependencies
 */
import { useState, useEffect, useCallback, useMemo, createElement } from '@wordpress/element'
import { __ } from '@wordpress/i18n'
import { Snackbar } from '@wordpress/components'

/**
 * Internal dependencies
 */
import { DashboardHeader, TabPanel, TableSkeleton } from '@rank-math/components'
import Dashboard from './Dashboard'
import Analyses from './Analyses'
import Reports from './Reports'
import { DEFAULT_TAB, getActiveTab, setTabInUrl } from './utils/urlState'
import { UpgradeToUnlockModal, ActivateTrialModal, FreeUpsellModal } from './shared/Modals'
import { getLimitForTrigger } from './shared/Modals/FreeUpsellModal'
import GatedPreview from './Dashboard/GatedPreview'
import Connect from './Connect'
import useAccount from './shared/hooks/useAccount'
import { AccountProvider } from './shared/context/AccountContext'
import { trackEvent } from './utils/tracking'

/**
 * Build the tabs array consumed by `@rank-math/components` TabPanel.
 *
 * @return {Array<Object>} Tab config objects.
 */
const getTabs = () => [
	{
		name: DEFAULT_TAB,
		title: __( 'Dashboard', 'seo-by-rank-math' ),
		className: 'rank-math-ai-visibility-dashboard-tab rank-math-tab',
		view: Dashboard,
	},
	{
		name: 'analyses',
		title: __( 'Analyses & Transcripts', 'seo-by-rank-math' ),
		className: 'rank-math-ai-visibility-analyses-tab rank-math-tab',
		view: Analyses,
	},
	{
		name: 'reports',
		title: __( 'Reports & Export', 'seo-by-rank-math' ),
		className: 'rank-math-ai-visibility-reports-tab rank-math-tab',
		view: Reports,
	},
]

// Frequency options from GET /me; an empty allowlist hides the field.
const resolveIntervals = ( options, allowed ) => {
	if ( ! Array.isArray( allowed ) ) {
		return options
	}

	if ( allowed.length === 0 ) {
		return []
	}

	return options.map( ( option ) => ( { ...option, disabled: ! allowed.includes( option.value ) } ) )
}

const App = ( { config = {} } ) => {
	const [ activeTab, setActiveTab ] = useState( getActiveTab( DEFAULT_TAB ) )
	const [ snackbar, setSnackbar ] = useState( null )
	const [ upsellTrigger, setUpsellTrigger ] = useState( null )

	const showSnackbar = ( message ) => setSnackbar( message )
	const dismissSnackbar = () => setSnackbar( null )

	// Sync with browser back/forward — pushState does NOT fire popstate.
	useEffect( () => {
		const handlePopState = () => {
			setActiveTab( getActiveTab( DEFAULT_TAB ) )
		}

		window.addEventListener( 'popstate', handlePopState )
		return () => window.removeEventListener( 'popstate', handlePopState )
	}, [] )

	const handleTabSelect = ( tabName ) => {
		setTabInUrl( tabName )
		setActiveTab( tabName )
	}

	const {
		isSiteConnected,
		isPro,
		locales = [],
		languages = [],
		defaultLanguage = '',
		intervals: renderedIntervals = [],
		platforms = {},
		maxPlatforms: renderedMaxPlatforms = 1,
	} = rankMath.aiVisibility

	// Plan rules come from GET /me, never from the plan name.
	const { me, loading: accountLoading, isGated, notices, markNotice } = useAccount( { skip: ! isSiteConnected } )
	const capabilities = me?.capabilities ?? null

	// Blocked actions report the limit hit; banners report their own.
	const openUpsell = useCallback( ( trigger ) => {
		if ( ! trigger.endsWith( '_banner' ) ) {
			trackEvent( 'free_limit_reached', { limit: getLimitForTrigger( trigger ), trigger } )
		}
		setUpsellTrigger( trigger )
	}, [] )

	const account = useMemo( () => ( {
		plan: me?.plan ?? null,
		capabilities,
		freeCheck: capabilities?.free_check ?? null,
		isFree: !! capabilities?.free_check,
		notices,
		// Allowed when /me is unavailable; the backend still enforces.
		can: ( action ) => capabilities?.actions?.[ action ] !== false,
		openUpsell,
		markNotice,
	} ), [ me, capabilities, notices, openUpsell, markNotice ] )

	const intervals = resolveIntervals( renderedIntervals, capabilities?.analysis_frequency?.allowed )
	const maxPlatforms = capabilities?.platforms?.max ?? renderedMaxPlatforms

	// 403 from /me: the plan has no AI Visibility.
	const isPlanGated = isSiteConnected && isGated

	const renderTab = ( tab ) => {
		if ( ! isSiteConnected ) {
			return <Connect config={ config } />
		}

		if ( accountLoading ) {
			return <TableSkeleton columns={ 3 } rows={ 4 } />
		}

		if ( isPlanGated ) {
			return <GatedPreview />
		}

		return createElement( tab.view, { locales, languages, defaultLanguage, intervals, platforms, maxPlatforms, onBrandCreated: showSnackbar } )
	}

	return (
		<AccountProvider value={ account }>
			<DashboardHeader page={ __( 'AI Visibility', 'seo-by-rank-math' ) } />
			<div className="wrap rank-math-wrap rank-math-ai-visibility">

				<TabPanel
					key={ activeTab }
					className="rank-math-tabs"
					activeClass="is-active"
					initialTabName={ activeTab }
					tabs={ getTabs() }
					onSelect={ handleTabSelect }
				>
					{ ( tab ) => (
						<div className={ 'rank-math-ai-visibility__tab rank-math-ai-visibility__tab--' + tab.name }>
							{ renderTab( tab ) }
						</div>
					) }
				</TabPanel>

				{ isPlanGated && ( isPro ? <ActivateTrialModal /> : <UpgradeToUnlockModal /> ) }

				{ upsellTrigger && (
					<FreeUpsellModal
						trigger={ upsellTrigger }
						siteUrl={ account.freeCheck?.site_url }
						onClose={ () => setUpsellTrigger( null ) }
					/>
				) }
			</div>

			{ snackbar && (
				<Snackbar
					onRemove={ dismissSnackbar }
				>
					{ snackbar }
				</Snackbar>
			) }
		</AccountProvider>
	)
}

export default App
