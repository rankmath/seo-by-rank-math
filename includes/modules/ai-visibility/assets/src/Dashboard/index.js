/**
 * Dashboard tab
 *
 * @since 1.0.273
 */

/**
 * External dependencies
 */
import { isNil } from 'lodash'

/**
 * WordPress dependencies
 */
import { __, sprintf } from '@wordpress/i18n'
import { Notice } from '@wordpress/components'
import { useState, useEffect, useRef } from '@wordpress/element'
import { trendingUp, store } from '@wordpress/icons'

/**
 * Internal dependencies
 */
import useDashboard from '../shared/hooks/useDashboard'
import usePagination from '../shared/hooks/usePagination'
import { getBrand } from '../shared/services/api/aiVisibilityApi'
import { StatCard, EmptyState } from '../shared/components'
import { ConfirmModal, AddBrandModal, UpgradePlanModal } from '../shared/Modals'
import { useAccountContext, isPlanLimitError } from '../shared/context/AccountContext'
import { trackEvent } from '../utils/tracking'
import { getSiteLabel } from '../utils/siteLabel'
import BrandsTableToolbar from './BrandsTableToolbar'
import BrandsTable from './BrandsTable'
import FreeCheckCard from './FreeCheckCard'
import FreeTierNotice from './FreeTierNotice'
import BrandDetail from '../BrandDetail'
import { getActiveBrandId, navigateToBrand, navigateBackToDashboard } from '../utils/urlState'
import './Dashboard.scss'

const TOP_TIER_PLAN = 'expert' // no upgrade path — show limit-reached messaging

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/**
 * @param {Object|null} confirmBrand
 * @param {string}      confirmAction 'disable' | 'enable'
 * @return {string} Localised confirmation message.
 */
const getConfirmMessage = ( confirmBrand, confirmAction ) => {
	if ( ! confirmBrand ) {
		return ''
	}

	if ( confirmAction === 'enable' ) {
		return sprintf(
			/* translators: %s is the brand name, e.g. "Nike". */
			__( `Resume tracking "%s"? Analysis will run on the next scheduled cycle.`, 'seo-by-rank-math' ),
			confirmBrand.name
		)
	}

	return sprintf(
		/* translators: %s is the brand name, e.g. "Nike". */
		__( `Stop tracking "%s"? You can re-enable it later.`, 'seo-by-rank-math' ),
		confirmBrand.name
	)
}

/**
 * Resolve the display value for a summary StatCard.
 *
 * @param {Object}   options
 * @param {boolean}  options.loading   Whether the dashboard is still loading.
 * @param {boolean}  options.hasBrands Whether any brands are tracked.
 * @param {*}        options.raw       Raw summary value (may be null/undefined).
 * @param {Function} [options.format]  Optional formatter for a present value.
 * @return {string|number|null} Placeholder, null (empty), 0 (missing) or formatted value.
 */
const getStatValue = ( { loading, hasBrands, raw, format } ) => {
	if ( loading ) {
		return '—'
	}
	if ( ! hasBrands ) {
		return null
	}
	if ( isNil( raw ) ) {
		return 0
	}
	return format ? format( raw ) : raw
}

/**
 * @param {Object}   props
 * @param {Array}    [props.locales]         Locale options for the brand modals.
 * @param {Array}    [props.languages]       Output language options for the brand modals.
 * @param {string}   [props.defaultLanguage] Default language for new brands (site language).
 * @param {Object}   [props.platforms]       AI platform registry from PHP.
 * @param {number}   [props.maxPlatforms]    Platforms selectable on the current plan.
 * @param {Function} [props.onBrandCreated]  Callback when a new brand is successfully created.
 * @param {Array}    [props.intervals]       Interval options for the brand modals.
 * @return {JSX.Element} Rendered component.
 */
const Dashboard = ( { locales = [], languages = [], defaultLanguage = '', platforms = {}, maxPlatforms = 1, onBrandCreated = () => {}, intervals = [] } ) => {
	const [ activeBrandId, setActiveBrandId ] = useState( getActiveBrandId )

	useEffect( () => {
		const handlePopState = () => setActiveBrandId( getActiveBrandId() )
		window.addEventListener( 'popstate', handlePopState )
		return () => window.removeEventListener( 'popstate', handlePopState )
	}, [] )

	const {
		brands,
		summary,
		loading,
		error,
		handleSearch,
		handleAddBrand,
		handleUpdateBrand,
		handleDisableBrand,
		handleEnableBrand,
	} = useDashboard()

	const { plan, capabilities, isFree, freeCheck, notices, can, openUpsell, markNotice } = useAccountContext()

	const [ isAddModalOpen, setAddModalOpen ] = useState( false )
	const [ editBrand, setEditBrand ] = useState( null )
	const [ isSaving, setIsSaving ] = useState( false )
	const [ saveError, setSaveError ] = useState( null )

	const [ confirmBrand, setConfirmBrand ] = useState( null )
	const [ confirmAction, setConfirmAction ] = useState( 'delete' )
	const [ isProcessing, setIsProcessing ] = useState( false )
	const [ actionError, setActionError ] = useState( null )

	const [ isUpgradeModalOpen, setUpgradeModalOpen ] = useState( false )

	// Search is debounced 300ms.
	const [ searchQuery, setSearchQuery ] = useState( '' )
	const isFirstSearchRender = useRef( true )

	const { pagination, pageItems, total, pages, onPageChange, onPerPageChange, resetPage } =
		usePagination( brands, { perPage: 10, syncUrl: true } )

	useEffect( () => {
		if ( isFirstSearchRender.current ) {
			isFirstSearchRender.current = false
			return
		}

		const timer = setTimeout( () => {
			handleSearch( searchQuery.trim() )
			resetPage()
		}, 300 )
		return () => clearTimeout( timer )
	}, [ searchQuery, handleSearch, resetPage ] )

	const hasActiveSearch = !! searchQuery.trim()
	const isEmpty = ! loading && brands.length === 0 && ! hasActiveSearch

	const openDisableConfirm = ( brand ) => {
		if ( ! can( 'reanalyze' ) ) {
			openUpsell( 'pause_tracking' )
			return
		}
		setConfirmBrand( brand )
		setConfirmAction( brand?.status === 'inactive' ? 'enable' : 'disable' )
	}
	const closeConfirm = () => {
		setConfirmBrand( null )
		setActionError( null )
	}

	const confirmTitle = confirmAction === 'enable'
		? __( 'Activate brand?', 'seo-by-rank-math' )
		: __( 'Deactivate brand?', 'seo-by-rank-math' )

	const confirmMessage = getConfirmMessage( confirmBrand, confirmAction )

	const closeAddModal = () => {
		setAddModalOpen( false )
		setEditBrand( null )
		setSaveError( null )
	}

	// The count also covers brands added since the page loaded.
	const brandLimit = capabilities?.brands?.max ?? null
	const isAtBrandLimit = ! can( 'create_brand' ) || ( null !== brandLimit && brands.length >= brandLimit )

	const openAddBrand = () => {
		if ( isAtBrandLimit ) {
			if ( isFree ) {
				openUpsell( 'add_brand' )
			} else {
				setUpgradeModalOpen( true )
			}
			return
		}
		setEditBrand( null )
		setAddModalOpen( true )
	}

	const openEditBrand = async ( brand ) => {
		if ( ! can( 'edit_brand' ) ) {
			openUpsell( 'edit_brand' )
			return
		}
		setEditBrand( brand )
		setAddModalOpen( true )
		try {
			const result = await getBrand( brand.id )
			if ( result?.brand ) {
				setEditBrand( result.brand )
			}
		} catch {
			// keep the partial brand already set
		}
	}

	// The free check belongs to the account, brands to the site: only show the banners where the free brand is listed.
	// A search can hide it, so keep the last unfiltered answer while one is active.
	const freeBrand = freeCheck?.used ? brands.find( ( brand ) => brand.id === freeCheck.brand_uuid ) : undefined
	const hasFreeBrandRef = useRef( false )
	if ( ! loading && ! hasActiveSearch ) {
		hasFreeBrandRef.current = !! freeBrand
	}
	const hasFreeBrand = !! freeBrand || hasFreeBrandRef.current
	// Used, but not here: another site, a changed site URL, or a purged brand.
	const isUsedElsewhere = isFree && !! freeCheck?.used && ! hasFreeBrand
	const usedOnSite = getSiteLabel( freeCheck?.site_url )
	const usedElsewhereText = usedOnSite
		? sprintf(
			/* translators: %s: site the free analysis was run on */
			__( 'Your one-time free analysis was run on %s. To analyze this site, choose a Rank Math AI plan.', 'seo-by-rank-math' ),
			usedOnSite
		)
		: __( 'Your one-time free analysis has already been used. To analyze this site, choose a Rank Math AI plan.', 'seo-by-rank-math' )

	// Free-plan banners show until closed; "week" replaces "ready" after 7 days.
	const completedAt = freeCheck?.completed_at ? Date.parse( freeCheck.completed_at ) : NaN
	const isWeekDue = isFree && hasFreeBrand && ! isNaN( completedAt ) && Date.now() - completedAt >= WEEK_MS
	const showWeekBanner = isWeekDue && ! notices.week
	// last_analyzed covers a run that finished after /me loaded.
	const hasResults = hasFreeBrand && (
		'completed' === freeCheck.status || !! freeBrand?.last_analyzed
	)

	const weekTracked = useRef( false )

	useEffect( () => {
		if ( ! showWeekBanner || weekTracked.current ) {
			return
		}
		weekTracked.current = true
		trackEvent( 'free_limit_reached', { limit: 'ai_visibility_refresh', trigger: 'week_banner' } )
	}, [ showWeekBanner ] )

	const showReadyBanner = isFree && hasResults && ! isWeekDue && ! notices.ready

	const handleSaveBrand = async ( data ) => {
		setSaveError( null )
		setIsSaving( true )
		try {
			if ( editBrand ) {
				await handleUpdateBrand( editBrand.id, data )
			} else {
				await handleAddBrand( data )
				onBrandCreated( __( 'Brand added! The first analysis is running — data will appear in approximately 10 minutes.', 'seo-by-rank-math' ) )
			}
			closeAddModal()
		} catch ( err ) {
			if ( isFree && isPlanLimitError( err ) ) {
				closeAddModal()
				openUpsell( editBrand ? 'edit_brand' : 'add_brand' )
				return
			}
			setSaveError( err?.message || __( 'Something went wrong. Please try again.', 'seo-by-rank-math' ) )
		} finally {
			setIsSaving( false )
		}
	}

	const onConfirmAction = async () => {
		if ( ! confirmBrand ) {
			return
		}
		setIsProcessing( true )
		setActionError( null )
		try {
			if ( confirmAction === 'disable' ) {
				await handleDisableBrand( confirmBrand.id )
			} else if ( confirmAction === 'enable' ) {
				await handleEnableBrand( confirmBrand.id )
			}
			closeConfirm()
		} catch ( err ) {
			if ( isFree && isPlanLimitError( err ) ) {
				closeConfirm()
				openUpsell( 'pause_tracking' )
				return
			}
			setActionError( err?.message ?? __( 'Action failed. Please try again.', 'seo-by-rank-math' ) )
		} finally {
			setIsProcessing( false )
		}
	}

	const handleViewBrand = ( brand ) => {
		navigateToBrand( brand.id )
		setActiveBrandId( brand.id )
	}

	const handleBackToDashboard = () => {
		navigateBackToDashboard()
		setActiveBrandId( null )
	}

	if ( activeBrandId ) {
		return (
			<BrandDetail
				brandId={ activeBrandId }
				onBack={ handleBackToDashboard }
				locales={ locales }
				languages={ languages }
				defaultLanguage={ defaultLanguage }
				intervals={ intervals }
				platforms={ platforms }
				maxPlatforms={ maxPlatforms }
			/>
		)
	}

	const ns = 'rank-math-ai-visibility-dashboard'

	return (
		<div className={ ns }>

			{ showWeekBanner && (
				<FreeTierNotice
					variant="week"
					onSeePlans={ () => openUpsell( 'week_banner' ) }
					onClose={ () => markNotice( 'week' ) }
				/>
			) }

			{ showReadyBanner && (
				<FreeTierNotice
					variant="ready"
					onSeePlans={ () => openUpsell( 'ready_banner' ) }
					onClose={ () => markNotice( 'ready' ) }
				/>
			) }

			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ error }
				</Notice>
			) }

			<div className={ `${ ns }__stats` }>
				<StatCard
					className="rank-math-ai-visibility-stat-card--active-brands"
					icon=" rm-icon rm-icon-ai-visibility"
					label={ __( 'Global AI Visibility Score', 'seo-by-rank-math' ) }
					value={ getStatValue( { loading, hasBrands: brands.length > 0, raw: summary?.ai_visibility_score, format: ( v ) => v + '/100' } ) }
					tooltip={ __( 'Average rank score across all tracked brands.', 'seo-by-rank-math' ) }
				/>
				<StatCard
					className="rank-math-ai-visibility-stat-card--analyses"
					icon={ trendingUp }
					label={ __( 'Analyses in the last 7 days', 'seo-by-rank-math' ) }
					value={ getStatValue( { loading, hasBrands: brands.length > 0, raw: summary?.analyses_last_7d } ) }
					tooltip={ __( 'Total analysis runs completed in the past 24 hours.', 'seo-by-rank-math' ) }
				/>
				<StatCard
					className="rank-math-ai-visibility-stat-card--mentions"
					icon="rm-icon rm-icon-comments"
					label={ __( 'Avg mentions per brand', 'seo-by-rank-math' ) }
					value={ getStatValue( { loading, hasBrands: brands.length > 0, raw: summary?.avg_mentions_per_brand } ) }
					tooltip={ __( 'Average number of AI-generated mentions across all tracked brands.', 'seo-by-rank-math' ) }
				/>
			</div>

			{ isEmpty && isFree && 'available' === freeCheck?.status && (
				<FreeCheckCard onStart={ openAddBrand } />
			) }

			{ isEmpty && isUsedElsewhere && (
				<div className={ `${ ns }__empty` }>
					<EmptyState
						icon={ store }
						heading={ __( 'You\'ve used your free analysis', 'seo-by-rank-math' ) }
						description={ usedElsewhereText }
						ctaLabel={ __( 'See AI plans', 'seo-by-rank-math' ) }
						onCta={ () => openUpsell( 'used_elsewhere' ) }
					/>
				</div>
			) }

			{ isEmpty && ! isUsedElsewhere && ! ( isFree && 'available' === freeCheck?.status ) && (
				<div className={ `${ ns }__empty` }>
					<EmptyState
						icon={ store }
						heading={ __( 'No brands or products tracked yet', 'seo-by-rank-math' ) }
						description={ __(
							'Add a brand or a specific product to see how you rank against competitors. Monitor your AI visibility, discover where you stand, and uncover opportunities to grow.',
							'seo-by-rank-math'
						) }
						ctaLabel={ __( '+ Add Your First Brand', 'seo-by-rank-math' ) }
						onCta={ openAddBrand }
					/>
				</div>
			) }

			{ ! isEmpty && (
				<div className={ `${ ns }__table-card` }>
					<BrandsTableToolbar
						searchValue={ searchQuery }
						onSearchChange={ setSearchQuery }
						onAdd={ openAddBrand }
					/>

					<BrandsTable
						brands={ pageItems }
						loading={ loading }
						pagination={ { ...pagination, total, pages } }
						isMuted={ isFree }
						onView={ handleViewBrand }
						onEdit={ openEditBrand }
						onDisable={ ( brand ) => openDisableConfirm( brand ) }
						onPageChange={ onPageChange }
						onPerPageChange={ onPerPageChange }
					/>
				</div>
			) }

			{ isAddModalOpen && (
				<AddBrandModal
					brand={ editBrand }
					onSave={ handleSaveBrand }
					onClose={ closeAddModal }
					isSaving={ isSaving }
					apiError={ saveError }
					locales={ locales }
					languages={ languages }
					defaultLanguage={ defaultLanguage }
					intervals={ intervals }
					platforms={ platforms }
					maxPlatforms={ maxPlatforms }
				/>
			) }

			{ isUpgradeModalOpen && (
				<UpgradePlanModal
					plan={ plan ?? '' }
					isTopTier={ TOP_TIER_PLAN === plan }
					onClose={ () => setUpgradeModalOpen( false ) }
				/>
			) }

			{ confirmBrand && (
				<ConfirmModal
					title={ confirmTitle }
					message={ confirmMessage }
					confirmLabel={ confirmAction === 'enable'
						? __( 'Activate', 'seo-by-rank-math' )
						: __( 'Deactivate', 'seo-by-rank-math' )
					}
					isDestructive={ confirmAction === 'disable' }
					isProcessing={ isProcessing }
					error={ actionError }
					onConfirm={ onConfirmAction }
					onCancel={ closeConfirm }
				/>
			) }

		</div>
	)
}

export default Dashboard
